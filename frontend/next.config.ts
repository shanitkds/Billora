import type { NextConfig } from "next";

/** In dev the browser talks to Next on :3000; `/api/*` is forwarded to the gateway (in prod, Nginx does this). */
const GATEWAY_URL = process.env.GATEWAY_URL ?? "http://localhost:4000";

const nextConfig: NextConfig = {
  // Self-contained server (.next/standalone) for the Docker image.
  output: "standalone",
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
    return [
      { source: "/api/:path*", destination: `${GATEWAY_URL}/api/:path*` },
      // Socket.IO (real-time notifications). Next redirects "/socket.io/" → "/socket.io"
      // before rewrites run, so the client asks for "/socket.io" (addTrailingSlash: false)
      // and the gateway receives its default "/socket.io/".
      { source: "/socket.io", destination: `${GATEWAY_URL}/socket.io/` },
    ];
  },
};

export default nextConfig;
