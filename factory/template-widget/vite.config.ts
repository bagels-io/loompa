import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

// While you develop, this stands in for the host's database behind src/store.ts: data/<key> is kept in memory
// until the dev server stops. The factory's test server and the real host provide the same addresses.
function devStore(): Plugin {
  const data = new Map<string, string>();
  return {
    name: "dev-store",
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const m = /^\/data\/([^/?]+)/.exec(req.url ?? "");
        if (!m) return next();
        const send = (code: number, body = "{}") => res.writeHead(code, { "content-type": "application/json" }).end(body);
        if (req.method === "GET") return data.has(m[1]) ? send(200, data.get(m[1])) : send(404);
        if (req.method === "DELETE") return data.delete(m[1]), send(200);
        if (req.method !== "PUT") return send(405);
        let body = "";
        req.on("data", (d) => (body += d));
        req.on("end", () => (data.set(m[1], body), send(200)));
      });
    },
  };
}

// Data sources on other sites (source?url=..., from src/source.ts): read here for the app, as the host does, but only
// the addresses the request lists under "## Data sources" (spec/seed.txt, which the factory puts in the app's folder).
function sourceReads(): Plugin {
  return {
    name: "source-reads",
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const url = new URL(req.url ?? "/", "http://x");
        if (!/\/source$/.test(url.pathname)) return next();
        const seedFile = join(server.config.root, "spec", "seed.txt");
        const seed = existsSync(seedFile) ? readFileSync(seedFile, "utf8") : "";
        const section = /^##\s*Data sources\s*$([\s\S]*?)(?=^##\s|(?![\s\S]))/im.exec(seed)?.[1] ?? "";
        const listed = (section.match(/\bhttps?:\/\/[^\s<>"'`)\]|]+/gi) ?? []).map((x) => x.replace(/[.,;:]+$/, ""));
        let target: URL;
        try {
          target = new URL(url.searchParams.get("url") ?? "");
        } catch {
          return void res.writeHead(400, { "content-type": "application/json" }).end('{"error":"Give the address as ?url="}');
        }
        const ok = listed.some((l) => {
          try {
            const u = new URL(l);
            return u.origin === target.origin && u.pathname === target.pathname;
          } catch {
            return false;
          }
        });
        if (!ok) return void res.writeHead(403, { "content-type": "application/json" }).end('{"error":"Not listed under Data sources"}');
        try {
          const r = await fetch(target, { redirect: "manual" });
          res.writeHead(r.status, { "content-type": r.headers.get("content-type") ?? "text/plain" }).end(Buffer.from(await r.arrayBuffer()));
        } catch {
          res.writeHead(502, { "content-type": "application/json" }).end('{"error":"The source could not be reached"}');
        }
      });
    },
  };
}

// Reads of other systems on the host's own site (such as /demo/kestrel-falls/data.js) go to the host the app will run
// in (SOFTFAC_HOST, set by the factory), so the app reads the same data while you develop as it will in use.
function hostReads(): Plugin {
  const host = (process.env.SOFTFAC_HOST ?? "").replace(/\/+$/, "");
  return {
    name: "host-reads",
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const url = req.url ?? "/";
        const path = url.split("?")[0];
        const own = path === "/" || /^\/(src|@|node_modules|data)\//.test(path) || existsSync(join(server.config.root, path)) || existsSync(join(server.config.root, "public", path));
        if (!host || req.method !== "GET" || own || !/\.[a-z0-9]+$/i.test(path)) return next();
        try {
          const r = await fetch(host + url);
          res.writeHead(r.status, { "content-type": r.headers.get("content-type") ?? "application/octet-stream" }).end(Buffer.from(await r.arrayBuffer()));
        } catch {
          res.writeHead(502).end();
        }
      });
    },
  };
}

export default defineConfig({ plugins: [react(), devStore(), sourceReads(), hostReads()] });
