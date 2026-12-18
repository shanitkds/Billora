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

/**
 * DEV ONLY: Windows Smart App Control can block Next's native compiler, so scripts/dev.mjs
 * falls back to `next dev --webpack` on the WASM compiler and sets BILLORA_DEV_WASM=1.
 * Webpack does not read the `turbopack.rules` above, so run the same Tailwind loader here.
 * Without that variable there is no `webpack` key at all: production `next build` (Turbopack)
 * and the Docker image are unchanged (Next 16 refuses to build with a webpack config).
 */
if (process.env.BILLORA_DEV_WASM === "1") {
  nextConfig.webpack = (config) => {
    config.module.rules.push({
      // Matched via `resource`, not a top-level `test`/`include`: Next treats those as a custom
      // CSS setup and turns its own CSS handling off. This rule only pre-compiles Tailwind;
      // Next's built-in CSS loaders still process the result.
      resource: { and: [/\.css$/], not: [/node_modules/] }, // our own CSS (app/globals.css)
      enforce: "pre",
      use: [require.resolve("@tailwindcss/turbopack")],
    });
    return config;
  };
}

export default nextConfig;
