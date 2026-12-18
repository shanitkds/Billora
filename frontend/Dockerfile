# syntax=docker/dockerfile:1
# Web (Next.js, standalone output) on port 3000.
# Build from the REPO ROOT (the one package-lock.json lives there):
#   docker build -f frontend/Dockerfile -t billora-web .
#   docker build -f frontend/Dockerfile --build-arg NEXT_PUBLIC_API_URL=https://candidate3-api.kabanitech.com -t billora-web .

# ---- base: manifests only, so the npm layer stays cached until a package.json changes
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

# ---- build
FROM base AS build
RUN --mount=type=cache,target=/root/.npm npm ci -w @billora/frontend --ignore-scripts --no-audit --no-fund
COPY frontend/ frontend/
# public/ is optional: git does not keep an empty folder, so make sure it exists for the runtime COPY.
RUN mkdir -p frontend/public
# Both are baked in at build time, so they are build args (never secrets):
#  - NEXT_PUBLIC_API_URL: the API origin the browser calls (production: the api domain).
#    Empty = same origin through the rewrites below.
#  - GATEWAY_URL: target of the /api/* and /socket.io rewrites (only used when the API is same-origin).
ARG NEXT_PUBLIC_API_URL=
ARG GATEWAY_URL=http://gateway:4000
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL \
    GATEWAY_URL=$GATEWAY_URL \
    NEXT_TELEMETRY_DISABLED=1
RUN npm run build -w @billora/frontend

# ---- runtime: the standalone server only (it carries its own trimmed node_modules)
FROM node:24-alpine AS runtime
WORKDIR /app
# Docker sets HOSTNAME to the container id; Next's server listens on HOSTNAME, so force all interfaces.
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    HOSTNAME=0.0.0.0 \
    PORT=3000
# Owned by "node" because Next writes its cache under .next/ at runtime.
COPY --from=build --chown=node:node /app/frontend/.next/standalone ./
COPY --from=build --chown=node:node /app/frontend/.next/static ./frontend/.next/static
COPY --from=build --chown=node:node /app/frontend/public ./frontend/public
USER node
EXPOSE 3000
# /login is public, so it answers 200 without a session cookie.
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD wget -qO /dev/null "http://127.0.0.1:${PORT:-3000}/login" || exit 1
CMD ["node", "frontend/server.js"]

