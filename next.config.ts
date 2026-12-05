import { execSync } from "node:child_process";
import type { NextConfig } from "next";

// The web app's version: the number of commits it was built from (shown next to the logo).
function commitCount() {
  try {
    return execSync("git rev-list --count HEAD", { stdio: ["ignore", "pipe", "ignore"] })
      .toString()
      .trim();
  } catch {
    return "";
  }
}

const nextConfig: NextConfig = {
  env: { APP_VERSION: commitCount() },
  // The dev server is reached over Tailscale from other devices, not just
  // localhost; without this Next blocks HMR and /_next/* asset requests.
  allowedDevOrigins: ["bagels-dev", "bagels-dev.tail594603.ts.net"],
  cacheComponents: true,
  // The team page is now a section of the landing page.
  async redirects() {
    return [{ source: "/team", destination: "/#team", permanent: false }];
  },
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
