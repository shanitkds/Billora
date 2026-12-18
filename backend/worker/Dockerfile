# syntax=docker/dockerfile:1
# Worker: processes BullMQ notification jobs and emits Socket.IO events (no port).
# Build from the REPO ROOT (the one package-lock.json lives there):
#   docker build -f backend/worker/Dockerfile -t billora-worker .

# ---- base: manifests only, so the npm layers stay cached until a package.json changes
FROM node:24-alpine AS base
WORKDIR /app
# Retries for flaky networks; the BuildKit cache mount below shares downloads between images.
ENV npm_config_fetch_retries=5 \
    npm_config_fetch_retry_mintimeout=20000 \
    npm_config_fetch_retry_maxtimeout=120000
# npm ci checks the whole lockfile, so every workspace manifest must be present.
COPY package.json package-lock.json ./
COPY backend/auth/package.json backend/auth/
COPY backend/billing/package.json backend/billing/
COPY backend/gateway/package.json backend/gateway/
COPY backend/worker/package.json backend/worker/
COPY frontend/package.json frontend/

# ---- build: this service's deps + the root dev tools (tsup, typescript), then bundle to dist/
FROM base AS build
RUN --mount=type=cache,target=/root/.npm npm ci -w @billora/worker --include-workspace-root --ignore-scripts --no-audit --no-fund
COPY tsconfig.base.json tsup.config.ts ./
COPY backend/worker/ backend/worker/
RUN npm run build -w @billora/worker

# ---- runtime: production deps + dist only, running as the non-root "node" user
FROM base AS runtime
ENV NODE_ENV=production
RUN --mount=type=cache,target=/root/.npm npm ci -w @billora/worker --omit=dev --ignore-scripts --no-audit --no-fund
COPY --from=build /app/backend/worker/dist backend/worker/dist
WORKDIR /app/backend/worker
USER node
# No HTTP port: the worker writes a heartbeat file every 10 s while it is running AND connected
# to Redis (src/lib/heartbeat.ts). Healthy = the file was written less than 60 s ago.
HEALTHCHECK --interval=15s --timeout=5s --start-period=30s --retries=3 \
  CMD node -e "const t=require('fs').statSync('/tmp/billora-worker-heartbeat').mtimeMs;process.exit(Date.now()-t<60000?0:1)" || exit 1
CMD ["node", "--enable-source-maps", "dist/index.js"]
