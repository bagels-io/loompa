import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The dev server is reached over Tailscale from other devices, not just
  // localhost; without this Next blocks HMR and /_next/* asset requests.
  allowedDevOrigins: ["bagels-dev", "bagels-dev.tail594603.ts.net"],
  cacheComponents: true,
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
