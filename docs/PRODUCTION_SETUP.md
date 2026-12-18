# Billora – Production Setup Guide

This guide takes Billora from a fresh Linux server to a running, HTTPS-protected deployment with
CI/CD. Commands assume **Ubuntu 22.04/24.04** with a sudo user. Replace anything in `<angle brackets>`.

| | Production |
|---|---|
| Web app | https://candidate3.kabanitech.com → Next.js (`127.0.0.1:3000`) |
| API | https://candidate3-api.kabanitech.com → API gateway (`127.0.0.1:4000`: `/api/*`, `/socket.io`) |
| Internal only | auth `:4001`, billing `:4002`, worker, Redis `:6379` (Docker network `billora`) |
| Database | MongoDB Atlas (`billora_auth`, `billora_billing`) |

```
Browser ──HTTPS──► Nginx (host) ──► web :3000            (candidate3.kabanitech.com)
        ──HTTPS──► Nginx (host) ──► gateway :4000         (candidate3-api.kabanitech.com)
                                     ├─► auth :4001 ─────► MongoDB Atlas
                                     ├─► billing :4002 ──► MongoDB Atlas, Redis (BullMQ)
                                     └─ Socket.IO ◄── Redis ◄── worker ──► MongoDB Atlas
```

---

## 1. Required software

| Where | Software |
|---|---|
| Server | Docker Engine 24+ with the Compose plugin v2.24+, Git, Nginx, Certbot, curl |
| Developer machine | Node.js 24 LTS (≥ 20.19 works), npm 10+, Docker Desktop (for Redis and stack tests) |
| Accounts | MongoDB Atlas cluster, DNS for `kabanitech.com`, GitHub repository admin (for secrets) |

## 2. Local development vs production

| | Local development | Production |
|---|---|---|
| Start | `npm run dev:redis` + `npm run dev` (+ `npm run dev -w @billora/frontend`) | `docker compose up -d --build --wait` (by `scripts/deploy.sh`) |
| Web → API | same origin: Next rewrites `/api/*` + `/socket.io` to `GATEWAY_URL` | browser calls `NEXT_PUBLIC_API_URL` (the api domain), CORS + cookies |
| Config | `backend/<service>/.env`, `frontend/.env.local` (`NEXT_PUBLIC_API_URL` empty) | root `.env` + `backend/<service>/.env` on the server only |
| `NODE_ENV` | `development` (pretty logs) | `production` (JSON logs; example secrets refused) |
| Cookies | `COOKIE_SECURE=false` (http://localhost) | `Secure` forced by compose (HTTPS) |
| MongoDB | Atlas (or any MongoDB) | Atlas |
| Redis | container `billora-redis` (`npm run dev:redis`) on `127.0.0.1:6379` | container `redis`, not published, AOF volume |
| Tests | `docker-compose.test.yml` adds a throw-away MongoDB + test secrets | never used on the server |

Local development:

```bash
npm ci
cp backend/auth/.env.example backend/auth/.env        # same for billing, gateway, worker
cp frontend/.env.example frontend/.env.local
npm run dev:redis                                      # Redis in Docker on :6379 (starts it again if it exists)
npm run seed                                           # demo user + sample data
npm run dev                                            # gateway, auth, billing, worker
npm run dev -w @billora/frontend                       # http://localhost:3000
```

## 3. Environment variables

Secrets live **only** on the server (and your machine), never in git: `.gitignore` excludes every
`.env*` except `.env.example`, and `.dockerignore` keeps them out of images. Services validate
their environment with zod at startup and exit with a list of what is missing or invalid, e.g.

```
❌ Invalid environment variables:
  - JWT_SECRET: JWT_SECRET still has the example value - set a real random secret in production
```

Generate secrets with `openssl rand -hex 32` (one per secret).

### Root `.env` (compose-level, public values only) — from `.env.example`

| Variable | Used by | Production value |
|---|---|---|
| `PUBLIC_WEB_URL` | compose → gateway `CORS_ORIGIN` | `https://candidate3.kabanitech.com` |
| `NEXT_PUBLIC_API_URL` | compose → web **build arg** (baked into the browser bundle) | `https://candidate3-api.kabanitech.com` |

### `backend/auth/.env`

| Variable | Required | Notes |
|---|---|---|
| `MONGO_URI` | yes | Atlas URI **without** a database name |
| `AUTH_DB_NAME` | no | default `billora_auth` |
| `JWT_SECRET` | yes | ≥ 32 chars; **same value** in auth, billing, gateway |
| `JWT_REFRESH_SECRET` | yes | ≥ 32 chars, auth only, different from `JWT_SECRET` |
| `JWT_ACCESS_EXPIRES_IN` / `JWT_REFRESH_EXPIRES_IN` | no | `15m` / `7d` |
| `COOKIE_SECURE` | no | forced `true` by compose |
| `LOGIN_MAX_ATTEMPTS` / `LOGIN_LOCK_MINUTES` | no | `5` / `15` (per-email lock) |
| `SEED_DEMO`, `DEMO_EMAIL`, `DEMO_PASSWORD` | no | seeds the demo account on start; set your own password |
| `AUTH_PORT`, `LOG_LEVEL` | no | `4001`, `info` |

### `backend/billing/.env`

| Variable | Required | Notes |
|---|---|---|
| `MONGO_URI` | yes | same cluster as auth |
| `BILLING_DB_NAME` | no | `billora_billing` |
| `JWT_SECRET` | yes | same as auth |
| `REDIS_URL` | — | overridden by compose: `redis://redis:6379` |
| `SEED_DEMO` | no | sample customers for the demo user |
| `BILLING_MAINTENANCE` | no | `true` → billing API answers 503 |

### `backend/worker/.env`

| Variable | Required | Notes |
|---|---|---|
| `MONGO_URI` | yes | notifications are stored in `BILLING_DB_NAME` |
| `BILLING_DB_NAME` | no | `billora_billing` (must match billing) |
| `REDIS_URL` | — | overridden by compose |
| `WORKER_CONCURRENCY` | no | `5` |
| `SHUTDOWN_TIMEOUT_MS` | no | `10000` (compose `stop_grace_period` is 15 s) |

### `backend/gateway/.env`

| Variable | Required | Notes |
|---|---|---|
| `JWT_SECRET` | yes | same as auth (verifies Socket.IO handshakes) |
| `CORS_ORIGIN` | — | overridden by compose from `PUBLIC_WEB_URL` |
| `AUTH_SERVICE_URL`, `BILLING_SERVICE_URL`, `REDIS_URL` | — | overridden by compose |
| `GATEWAY_MAINTENANCE` | no | `true` → whole API answers 503 (`/api/health` stays up) |

### Frontend

| Variable | Notes |
|---|---|
| `NEXT_PUBLIC_API_URL` | public API origin; empty in dev (same origin). **Never put secrets in `NEXT_PUBLIC_*`.** |
| `GATEWAY_URL` | dev rewrite target (`http://localhost:4000`) |

## 4. Docker images

One Dockerfile per app, always built with the **repo root** as context (the single
`package-lock.json` lives there):

| Image | Dockerfile | Port | Health check |
|---|---|---|---|
| `billora-web` | `frontend/Dockerfile` | 3000 | `GET /login` |
| `billora-gateway` | `backend/gateway/Dockerfile` | 4000 | `GET /api/health` |
| `billora-auth` | `backend/auth/Dockerfile` | 4001 | `GET /health` (+ `mongo` status) |
| `billora-billing` | `backend/billing/Dockerfile` | 4002 | `GET /health` (+ `mongo`, `redis`) |
| `billora-worker` | `backend/worker/Dockerfile` | – | heartbeat file written every 10 s while running + connected to Redis (healthy if < 60 s old) |

All are multi-stage on `node:24-alpine`: the build stage runs `npm ci` for one workspace and bundles
TypeScript with tsup (Next: `output: 'standalone'`); the runtime stage has production
dependencies + `dist/` only and runs as the non-root `node` user.

```bash
docker compose build                     # all images
docker compose build web                 # e.g. after changing NEXT_PUBLIC_API_URL
docker build -f backend/auth/Dockerfile -t billora-auth .   # one image by hand
```

## 5. Docker Compose

`docker-compose.yml` (project name `billora`) runs web, gateway, auth, billing, worker and redis on
the private network `billora`. Only `127.0.0.1:3000` and `127.0.0.1:4000` are published, for the
host Nginx. Every service has `restart: unless-stopped`, `init: true` (clean SIGTERM handling),
`no-new-privileges`, and JSON logs capped at 3 × 10 MB. Start order follows health checks:
redis → auth/billing/worker → gateway → web.

```bash
docker compose up -d --build --wait       # start / update, wait until healthy
docker compose ps                         # status + health
docker compose down                       # stop (volumes, i.e. Redis data, are kept)
```

## 6. Redis

Runs in the `redis` container (`redis:7-alpine`) with **AOF persistence** (`--appendonly yes`) on
the `billora_redis-data` volume and `--maxmemory-policy noeviction` (required by BullMQ). It is not
published, so only containers on the `billora` network can reach it. One instance serves the BullMQ
queue `notifications` and the Socket.IO Redis adapter.

Jobs: 5 attempts with exponential backoff (2, 4, 8, 16 s); invalid job data fails at once
(`UnrecoverableError`); failed jobs are **kept** for inspection; completed jobs keep the last 1000.
Notifications are idempotent (unique `dedupeKey` + `deliveredAt`), so retries never notify twice.

```bash
docker compose exec redis redis-cli ping
docker compose exec redis redis-cli zcard bull:notifications:failed      # failed jobs
docker compose exec redis redis-cli zrange bull:notifications:failed 0 -1
docker compose exec redis redis-cli hgetall bull:notifications:<jobId>   # one job, incl. failedReason
```

## 7. MongoDB (Atlas)

1. Create a cluster and a database user with `readWrite` on `billora_auth` and `billora_billing`
   (Atlas → Database Access). Use a long generated password.
2. **Network Access:** add the server's public IP (`curl -4 ifconfig.me` on the server). Do not use
   `0.0.0.0/0`.
3. Copy the `mongodb+srv://…` URI **without** a database name into `MONGO_URI` of auth, billing and
   worker. URL-encode special characters in the password.
4. The services create their indexes on start; with `SEED_DEMO=true` the demo account and sample
   customers are created once (idempotent).

## 8. Server preparation and Nginx installation

```bash
# Docker Engine + Compose plugin (official repository)
curl -fsSL https://get.docker.com | sudo sh
sudo usermod -aG docker $USER && newgrp docker
docker compose version

# Nginx, Certbot, Git
sudo apt-get update
sudo apt-get install -y nginx certbot git curl
sudo systemctl enable --now nginx

# Firewall: SSH + HTTP + HTTPS only (3000/4000 are bound to 127.0.0.1 anyway)
sudo ufw allow OpenSSH && sudo ufw allow 'Nginx Full' && sudo ufw enable
```

Get the code (a read-only **deploy key** if the repository is private:
`ssh-keygen -t ed25519 -f ~/.ssh/billora_deploy`, add the `.pub` under GitHub → Settings → Deploy keys):

```bash
git clone https://github.com/shanitkds/Billora.git ~/billora     # or git@github.com:… with the deploy key
cd ~/billora
cp .env.example .env
for s in auth billing gateway worker; do cp backend/$s/.env.example backend/$s/.env; done
chmod 600 .env backend/*/.env
nano backend/auth/.env      # fill in MONGO_URI, JWT_SECRET, JWT_REFRESH_SECRET, NODE_ENV=production …
docker compose up -d --build --wait
curl -s http://127.0.0.1:4000/api/health && curl -sI http://127.0.0.1:3000/login | head -1
```

## 9. DNS

At the DNS provider for `kabanitech.com`, create (or ask the domain owner for):

| Type | Name | Value |
|---|---|---|
| A | `candidate3` | `<server IPv4>` |
| A | `candidate3-api` | `<server IPv4>` |
| AAAA (optional) | both | `<server IPv6>` |

Check: `dig +short candidate3.kabanitech.com` and `dig +short candidate3-api.kabanitech.com` both
return the server IP before requesting certificates.

## 10. SSL certificates (Let's Encrypt) and the final Nginx config

`deploy/nginx/billora.conf` needs the certificate first, so bootstrap with the HTTP-only config:

```bash
cd ~/billora
sudo mkdir -p /var/www/certbot
sudo cp deploy/nginx/billora-bootstrap.conf /etc/nginx/sites-available/billora.conf
sudo ln -sf /etc/nginx/sites-available/billora.conf /etc/nginx/sites-enabled/billora.conf
sudo nginx -t && sudo systemctl reload nginx

# One certificate for both names, via the webroot (Nginx keeps running)
sudo certbot certonly --webroot -w /var/www/certbot --cert-name billora \
  -d candidate3.kabanitech.com -d candidate3-api.kabanitech.com \
  --email <your-email> --agree-tos --no-eff-email

# certbot's recommended TLS settings, referenced by billora.conf
sudo curl -fsSL -o /etc/letsencrypt/options-ssl-nginx.conf \
  https://raw.githubusercontent.com/certbot/certbot/main/certbot-nginx/src/certbot_nginx/_internal/tls_configs/options-ssl-nginx.conf
[ -f /etc/letsencrypt/ssl-dhparams.pem ] || sudo openssl dhparam -out /etc/letsencrypt/ssl-dhparams.pem 2048

# Final config: HTTPS, HTTP -> HTTPS redirect, WebSocket upgrade for /socket.io
sudo cp deploy/nginx/billora.conf /etc/nginx/sites-available/billora.conf
sudo nginx -t && sudo systemctl reload nginx

# Renewal (certbot installs a timer); reload Nginx after each renewal:
echo 'systemctl reload nginx' | sudo tee /etc/letsencrypt/renewal-hooks/deploy/reload-nginx.sh
sudo chmod +x /etc/letsencrypt/renewal-hooks/deploy/reload-nginx.sh
sudo certbot renew --dry-run
```

After changing the Nginx config later: copy it again, `sudo nginx -t`, `sudo systemctl reload nginx`.

## 11. GitHub Actions

- **`.github/workflows/ci.yml`** — on pull requests and pushes to `main`: `npm ci` → lint (backend
  + frontend) → typecheck → unit + integration tests (real Redis service, in-memory MongoDB) →
  build → `npm audit --omit=dev --audit-level=high`; then a second job validates both compose files,
  builds every image, starts the production-like stack (`docker-compose.test.yml`), runs
  `scripts/smoke-test.mjs`, restarts the stack and checks persistence.
- **`.github/workflows/deploy.yml`** — runs only when CI **succeeded** for a **push to main**. It
  SSHes to the server and pipes `scripts/deploy.sh <sha>` to bash, which checks out exactly that
  commit, rebuilds, starts with `--wait`, probes health, and **rolls back automatically** to the
  previous commit if anything fails. Then it runs a read-only smoke test against the public domains.

Repository secrets (GitHub → Settings → Secrets and variables → Actions → *New repository secret*):

| Secret | Required | Value |
|---|---|---|
| `SERVER_HOST` | yes | server IP or hostname |
| `SERVER_USER` | yes | deploy user (member of the `docker` group, owns `~/billora`) |
| `SERVER_PORT` | no | SSH port (default `22`) |
| `SERVER_SSH_KEY` | yes | **private** key of a dedicated key pair (see below) |
| `SERVER_KNOWN_HOSTS` | yes | the server's host key line(s), **verified by you** (see below). The workflow never scans keys itself |
| `DEPLOY_PATH` | no | absolute checkout path on the server (default `/home/<SERVER_USER>/billora`, `/root/billora` for root); only letters, digits, `. _ - /`, no `..`, not a system directory |
| `SMOKE_EMAIL`, `SMOKE_PASSWORD` | no | an account for the read-only login check |

```bash
# On your machine: a key pair used ONLY by GitHub Actions
ssh-keygen -t ed25519 -C "billora-deploy" -f billora_actions -N ""
ssh-copy-id -i billora_actions.pub -p <port> <user>@<host>
cat billora_actions            # paste into SERVER_SSH_KEY, then delete both local files
```

`SERVER_KNOWN_HOSTS` protects the deploy against a man-in-the-middle, so verify it out of band:

```bash
# ON THE SERVER (console or an SSH session you already trust): the real fingerprints
for f in /etc/ssh/ssh_host_*_key.pub; do ssh-keygen -lf "$f"; done

# On your machine: fetch the keys, show their fingerprints, compare with the list above
ssh-keyscan -p <port> <host> > known_hosts.billora
ssh-keygen -lf known_hosts.billora
# Only if every fingerprint matches: paste the CONTENT of known_hosts.billora into SERVER_KNOWN_HOSTS
```

The deploy stops before connecting when `SERVER_HOST`, `SERVER_USER`, `SERVER_SSH_KEY` or
`SERVER_KNOWN_HOSTS` is missing, when host/user/port contain unexpected characters, when
`SERVER_KNOWN_HOSTS` has no key for that host, or when `DEPLOY_PATH` is not a safe absolute path.
SSH runs with `StrictHostKeyChecking=yes`.

Optional: GitHub → Settings → Environments → `production` → *Required reviewers* adds a manual
approval before each deploy. Actions are pinned to exact versions; pin to commit SHAs for stricter
supply-chain control.

## 12. Server deployment

Automatic: merge or push to `main` → CI → Deploy. Manual (same script, same rollback):

```bash
cd ~/billora
bash scripts/deploy.sh origin/main          # or a specific commit SHA
cat .deploy/history                         # what was deployed when
```

## 13. Production testing

```bash
# From any machine with Node 24 and the repo (npm ci):
WEB_URL=https://candidate3.kabanitech.com API_URL=https://candidate3-api.kabanitech.com \
SMOKE_EMAIL=<email> SMOKE_PASSWORD=<password> SMOKE_WRITE=false node scripts/smoke-test.mjs

# Full write test (creates a customer + invoice and waits for the real-time notification):
... SMOKE_WRITE=true node scripts/smoke-test.mjs
# After `docker compose restart` on the server: the invoice is still there
... node scripts/smoke-test.mjs --check-persistence
```

Manual checks: `curl -s https://candidate3-api.kabanitech.com/api/health`;
WebSocket upgrade through Nginx:

```bash
curl -si --http1.1 -H "Connection: Upgrade" -H "Upgrade: websocket" -H "Sec-WebSocket-Version: 13" \
  -H "Sec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==" \
  "https://candidate3-api.kabanitech.com/socket.io/?EIO=4&transport=websocket" | head -1   # 101 Switching Protocols
```

In the browser: log in on https://candidate3.kabanitech.com, create an invoice → a toast appears
without a refresh; DevTools → Network shows `wss://candidate3-api.kabanitech.com/socket.io/…`.

Local, production-like (what CI runs):

```bash
docker compose -f docker-compose.yml -f docker-compose.test.yml up -d --build --wait
node scripts/smoke-test.mjs
docker compose -f docker-compose.yml -f docker-compose.test.yml down -v
```

Unit + integration tests: `npm test` (MongoDB in memory). The BullMQ/Socket.IO-adapter tests need a
throw-away Redis: `docker run -d --rm -p 127.0.0.1:6390:6379 --name billora-test-redis redis:7-alpine`
then `REDIS_TEST_URL=redis://127.0.0.1:6390/15 npm test` (without it they are reported as *skipped*).

## 14. Logs

Every service logs JSON to stdout/stderr (Docker's `json-file` driver), with `name` = service.
Cookies, `Authorization`, `X-CSRF-Token` and `Set-Cookie` headers are redacted; job logs contain ids
only (no customer names or amounts).

```bash
docker compose logs -f                        # everything
docker compose logs -f --tail=100 gateway     # one service
docker compose logs worker | grep '"Job failed'
docker compose logs --since=1h billing
docker compose logs gateway | grep 'Socket connected'
sudo tail -f /var/log/nginx/access.log /var/log/nginx/error.log
```

## 15. Restarting services

```bash
docker compose restart worker                 # one service
docker compose up -d --wait                   # re-create changed services
docker compose up -d --force-recreate gateway # after editing backend/gateway/.env
docker compose build web && docker compose up -d --wait web   # after changing NEXT_PUBLIC_API_URL
sudo systemctl reload nginx                   # after editing the Nginx config
```

Maintenance mode without downtime: set `GATEWAY_MAINTENANCE=true` (or `BILLING_MAINTENANCE=true`)
and `docker compose up -d --force-recreate gateway`.

## 16. Troubleshooting

| Symptom | Cause / fix |
|---|---|
| Container exits at start with `Invalid environment variables` | fill in the listed variables in `backend/<service>/.env`; `docker compose logs <service>` |
| `MongoServerSelectionError` / auth or billing unhealthy | server IP not in the Atlas access list, wrong password encoding, wrong URI |
| Browser: CORS error | `PUBLIC_WEB_URL` must be exactly `https://candidate3.kabanitech.com` (no trailing slash); `docker compose up -d gateway` |
| Login works but you're logged out again / 401 loop | cookies need HTTPS (`Secure`): use the https:// URLs; check the system clock |
| `403 CSRF_INVALID` on every write | the web image was built with the wrong `NEXT_PUBLIC_API_URL`; rebuild `web` |
| No real-time toasts, polling every 30 s | `/socket.io` not upgraded: check Nginx `location /socket.io` + `Upgrade` headers, `docker compose logs gateway` |
| `notificationQueued: false` | Redis down: `docker compose ps redis`, `docker compose logs redis` |
| Jobs pile up | worker down: `docker compose logs worker`; failed jobs: see §6 |
| `502 Bad Gateway` from Nginx | container not running/healthy: `docker compose ps` |
| Certbot fails | DNS not pointing to the server yet, or port 80 blocked |
| `nginx -t` fails on missing certificate | install `billora-bootstrap.conf` first (§10) |

## 17. Backup and restore

**MongoDB (Atlas):** enable *Cloud Backup* on the cluster (continuous/snapshots, restore from the
Atlas UI). Manual logical backup from any machine with the MongoDB Database Tools:

```bash
mongodump  --uri "<MONGO_URI>" --db billora_auth    --archive=auth-$(date +%F).gz    --gzip
mongodump  --uri "<MONGO_URI>" --db billora_billing --archive=billing-$(date +%F).gz --gzip
mongorestore --uri "<MONGO_URI>" --archive=billing-2026-01-01.gz --gzip --drop   # restore (overwrites!)
```

**Redis** (queue state; losing it loses only pending notifications, never invoices):

```bash
docker compose exec redis redis-cli BGREWRITEAOF
docker run --rm -v billora_redis-data:/data -v "$PWD":/backup alpine \
  tar czf /backup/redis-$(date +%F).tgz -C /data .
# restore
docker compose stop redis
docker run --rm -v billora_redis-data:/data -v "$PWD":/backup alpine \
  sh -c 'rm -rf /data/* && tar xzf /backup/redis-<date>.tgz -C /data'
docker compose start redis
```

**Configuration:** keep an encrypted copy of `.env` and `backend/*/.env` outside the server
(password manager / secrets vault).

## 18. Rollback

`scripts/deploy.sh` rolls back automatically when the new version is not healthy. To roll back a
version that is healthy but wrong:

```bash
cd ~/billora
cat .deploy/history                  # find the last good commit
bash scripts/deploy.sh <good-sha>    # rebuilds and starts that commit (with its own safety net)
```

Or revert the commit on `main` (`git revert <sha>` + push): CI runs and deploys the revert, which
keeps git and the server in step. Database changes are not rolled back automatically; Billora has
no migrations, so code rollbacks are safe.
