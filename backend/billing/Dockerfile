# syntax=docker/dockerfile:1
# Billing service: customers, invoices, dashboard; enqueues notification jobs (port 4002).
# Build from the REPO ROOT (the one package-lock.json lives there):
#   docker build -f backend/billing/Dockerfile -t billora-billing .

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
RUN --mount=type=cache,target=/root/.npm npm ci -w @billora/billing --include-workspace-root --ignore-scripts --no-audit --no-fund
COPY tsconfig.base.json tsup.config.ts ./
COPY backend/billing/ backend/billing/
RUN npm run build -w @billora/billing

# ---- runtime: production deps + dist only, running as the non-root "node" user
FROM base AS runtime
ENV NODE_ENV=production
RUN --mount=type=cache,target=/root/.npm npm ci -w @billora/billing --omit=dev --ignore-scripts --no-audit --no-fund
COPY --from=build /app/backend/billing/dist backend/billing/dist
WORKDIR /app/backend/billing
USER node
EXPOSE 4002
# busybox wget is built into alpine; the port follows BILLING_PORT if it is overridden.
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD wget -qO /dev/null "http://127.0.0.1:${BILLING_PORT:-4002}/health" || exit 1
CMD ["node", "--enable-source-maps", "dist/index.js"]
