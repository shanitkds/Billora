import type { NextConfig } from "next";

/** In dev the browser talks to Next on :3000; `/api/*` is forwarded to the gateway (in prod, Nginx does this). */
const GATEWAY_URL = process.env.GATEWAY_URL ?? "http://localhost:4000";

const nextConfig: NextConfig = {
  experimental: {
    agentFeedback: true,
  },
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
  async rewrites() {
    return [{ source: "/api/:path*", destination: `${GATEWAY_URL}/api/:path*` }];
  },
};

export default nextConfig;
