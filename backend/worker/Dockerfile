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
# No HTTP port: every 10 s the worker checks itself (running + Redis answers PING) and only then
# writes a heartbeat file (src/lib/heartbeat.ts). Healthy = written less than 30 s ago.
# docker-compose.yml defines the same check explicitly; this one covers a plain `docker run`.
HEALTHCHECK --interval=15s --timeout=5s --start-period=30s --retries=3 \
  CMD node -e "const fs=require('fs');try{const age=Date.now()-fs.statSync('/tmp/billora-worker-heartbeat').mtimeMs;process.exit(age<30000?0:1)}catch{process.exit(1)}" || exit 1
CMD ["node", "--enable-source-maps", "dist/index.js"]
