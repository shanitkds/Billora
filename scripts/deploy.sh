#!/usr/bin/env bash
# Billora – deploy one commit ON THE SERVER, with automatic rollback.
# Called by .github/workflows/deploy.yml over SSH (the runner pipes this file to bash):
#   ssh user@host 'bash -s -- <commit-sha> <app-dir>' < scripts/deploy.sh
# Manual use on the server:
#   bash scripts/deploy.sh <commit-sha|origin/main> [app-dir]
#
# Steps: check config -> fetch + checkout the commit -> build images -> start the stack
# and wait for every health check -> local health probes. If anything after the checkout
# fails, the previous commit is checked out, rebuilt and started again, and the script exits 1.
set -Eeuo pipefail

TARGET="${1:?usage: deploy.sh <commit-sha|ref> [app-dir]}"
APP_DIR="${2:-$HOME/billora}"
APP_DIR="${APP_DIR/#\~/$HOME}" # a quoted "~/x" from the workflow
COMPOSE=(docker compose -f docker-compose.yml)
WAIT_TIMEOUT=240

log() { printf '[deploy %s] %s\n' "$(date -u +%H:%M:%S)" "$*"; }

cd "$APP_DIR"

# ---- 1. configuration must exist on the server (never in git)
missing=0
for file in .env backend/auth/.env backend/billing/.env backend/gateway/.env backend/worker/.env; do
  if [[ ! -f "$file" ]]; then
    log "MISSING $APP_DIR/$file (copy it from ${file}.example and fill it in)"
    missing=1
  fi
done
(( missing == 0 )) || exit 1

if [[ -n "$(git status --porcelain --untracked-files=no)" ]]; then
  log "The checkout has local changes to tracked files; refusing to deploy over them:"
  git status --short --untracked-files=no
  exit 1
fi

PREVIOUS="$(git rev-parse HEAD)"
log "Current commit: $PREVIOUS"

# ---- 2. get the commit
git fetch --prune --quiet origin
git checkout --quiet --detach "$TARGET"
CURRENT="$(git rev-parse HEAD)"
log "Deploying commit: $CURRENT"

probe() {
  curl -fsS --max-time 10 http://127.0.0.1:4000/api/health >/dev/null &&
    curl -fsS --max-time 10 -o /dev/null http://127.0.0.1:3000/login
}

start_stack() {
  "${COMPOSE[@]}" build --pull &&
    "${COMPOSE[@]}" up -d --remove-orphans --wait --wait-timeout "$WAIT_TIMEOUT" &&
    probe
}

rollback() {
  log "Deploy of $CURRENT FAILED - rolling back to $PREVIOUS"
  "${COMPOSE[@]}" ps || true
  "${COMPOSE[@]}" logs --tail=80 || true
  git checkout --quiet --detach "$PREVIOUS"
  if start_stack; then
    log "Rollback to $PREVIOUS is up and healthy"
  else
    log "ROLLBACK FAILED TOO - manual action needed (docs/PRODUCTION_SETUP.md, Rollback)"
  fi
  exit 1
}

# ---- 3. build + start, wait for health checks, probe
if ! start_stack; then
  rollback
fi

"${COMPOSE[@]}" ps
mkdir -p .deploy
printf '%s %s\n' "$(date -u +%FT%TZ)" "$CURRENT" >> .deploy/history
docker image prune -f >/dev/null || true
log "Deployed $CURRENT successfully"
