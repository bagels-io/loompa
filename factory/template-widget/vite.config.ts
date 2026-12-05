import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import { existsSync } from "node:fs";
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

export default defineConfig({ plugins: [react(), devStore(), hostReads()] });
