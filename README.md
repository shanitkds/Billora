# Billora – Mini Billing System

Billora is a small billing app. You can add **customers**, create **invoices** with line items, mark them **paid**, and see everything on a **dashboard**. When you create an invoice, a background worker sends you a **live notification** (a toast and the bell icon), with no page refresh.

It is built as **microservices**: an API Gateway, an Auth service, a Billing service and a Worker, with a Next.js frontend.

| | |
|---|---|
| **Live app** | https://candidate3.kabanitech.com |
| **Live API** | https://candidate3-api.kabanitech.com |
| **Test login** | `demo@billora.app` / `Demo@12345` |

---

## Contents

1. [Tech stack](#1-tech-stack)
2. [Architecture](#2-architecture)
3. [Folder structure](#3-folder-structure)
4. [Local setup](#4-local-setup)
5. [Test login](#5-test-login)
6. [API usage](#6-api-usage)
7. [Queue processing (BullMQ)](#7-queue-processing-bullmq)
8. [Real-time notifications (Socket.IO)](#8-real-time-notifications-socketio)
9. [Tests and code quality](#9-tests-and-code-quality)
10. [Deployment](#10-deployment)
11. [Incomplete features and known limitations](#11-incomplete-features-and-known-limitations)

---

## 1. Tech stack

| Part | Technology |
|---|---|
| Language | TypeScript everywhere |
| Repo | npm workspaces monorepo |
| Frontend | Next.js 16 (App Router), Tailwind CSS v4 (hand-built components, no UI library), TanStack Query, Redux Toolkit, react-hook-form + zod |
| Backend | Node.js 24, Express 5, zod validation, pino logging |
| Database | MongoDB Atlas (one database per service) |
| Queue | Redis + BullMQ |
| Real-time | Socket.IO (Redis adapter + Redis emitter) |
| DevOps | Docker, Docker Compose, Nginx + Let's Encrypt, GitHub Actions |

---

## 2. Architecture

```
                 Browser  (Next.js web app)
                    │
                    │  every call goes to  /api/*  and  /socket.io
                    ▼
        ┌──────────────────────────────┐
        │   API Gateway  :4000          │  proxy, CORS, rate limit, request id
        │   + Socket.IO server          │  checks the JWT, puts each user in room "user:<id>"
        └──────┬───────────────┬───────┘
               │               │
     /api/auth/*          /api/billing/*
               ▼               ▼
     ┌──────────────┐   ┌──────────────────┐
     │ Auth  :4001   │   │ Billing  :4002    │  customers, invoices, dashboard, notifications
     │ login, JWT    │   └────────┬─────────┘
     └──────┬───────┘            │ invoice created → add job to the queue
            │                    ▼
            │               ┌─────────┐
            │               │  Redis  │  BullMQ queue + Socket.IO messages
            │               └────┬────┘
            │                    ▼
            │             ┌──────────────┐
            │             │   Worker     │  saves the notification, then emits
            │             └──────┬───────┘  "notification:new" → Gateway → Browser
            ▼                    ▼
     MongoDB: billora_auth   MongoDB: billora_billing
```

**What each part does**

| Service | Port | Job |
|---|---|---|
| **Frontend** (`frontend/`) | 3000 | The web UI. It only ever talks to the gateway. |
| **Gateway** (`backend/gateway`) | 4000 | The single entry point. Forwards `/api/auth/*` to Auth and `/api/billing/*` to Billing. Also runs the Socket.IO server. |
| **Auth** (`backend/auth`) | 4001 | Login, logout, token refresh, current user. Issues JWTs in httpOnly cookies. |
| **Billing** (`backend/billing`) | 4002 | Customers, invoices, dashboard stats, notifications list. Adds a job to the queue when an invoice is created. |
| **Worker** (`backend/worker`) | – | No HTTP server. Takes jobs from the queue, saves notifications, sends them live. |
| **Redis** | 6379 | The BullMQ queue, and the channel between the worker and the gateway's Socket.IO. |

**Key design points**

- **Each service is standalone.** It has its own `.env`, database and helper code (`src/lib/`). There is no shared package, so any service can be read, run and deployed on its own.
- **Each service checks the JWT itself** with its own `authenticate` middleware. Billing does not blindly trust the gateway.
- **Same layers in every service:** `route (+ middlewares) → controller (HTTP only) → service (business logic) → model`.
- **Money is always stored as whole paise** (`12550` = ₹125.50). No floating-point maths is used for amounts, and the server always recalculates totals itself (it ignores totals sent by the client).
- **Security:** httpOnly cookies (`SameSite=Lax`, `Secure` in production), CSRF token on every write, rate limits (per IP, per email for failed logins, per user for writes), helmet, and every database query is limited to the logged-in user.

---

## 3. Folder structure

```
Billora/
├─ frontend/                Next.js app
│  ├─ app/                  pages: (auth)/login, (app)/dashboard, customers, invoices, notifications
│  └─ src/
│     ├─ components/        ui/ (Button, Modal, Table…) and layout/ (Sidebar, Topbar…)
│     ├─ features/          one folder per area: auth, customers, invoices, dashboard, notifications
│     ├─ api/               the one HTTP client (CSRF, token refresh, errors)
│     ├─ services/          one file per API area (customerService, invoiceService…)
│     ├─ store/             Redux: client-only state (user, sidebar, theme)
│     └─ providers/         Query, Auth, Toast, Socket providers
├─ backend/
│  ├─ gateway/              proxy + Socket.IO server
│  ├─ auth/                 login and tokens
│  ├─ billing/              customers, invoices, dashboard, queue producer
│  └─ worker/               BullMQ worker → notification → Socket.IO emit
├─ deploy/nginx/            Nginx configs for the server
├─ scripts/                 deploy.sh (runs on the server), smoke-test.mjs (end-to-end check)
├─ docs/PRODUCTION_SETUP.md full server guide (DNS, SSL, secrets, logs, backup, rollback)
├─ docker-compose.yml       production stack
├─ docker-compose.test.yml  test override (adds a throw-away MongoDB)
└─ .github/workflows/       ci.yml, deploy.yml
```

---

## 4. Local setup

### What you need

- **Node.js 24** (20.19 or newer works)
- **Docker** (only to run Redis locally)
- A **MongoDB Atlas** connection string (a free cluster is fine)

### Step by step

**1. Install dependencies** (one command for the whole monorepo)

```bash
npm install
```

**2. Create the env files.** Copy each `.env.example` and fill in the values:

```bash
cp backend/gateway/.env.example backend/gateway/.env
cp backend/auth/.env.example    backend/auth/.env
cp backend/billing/.env.example backend/billing/.env
cp backend/worker/.env.example  backend/worker/.env
cp frontend/.env.example        frontend/.env.local
```

What you must change:

| Variable | Where | Value |
|---|---|---|
| `MONGO_URI` | auth, billing, worker | Your Atlas connection string (no database name in it) |
| `JWT_SECRET` | gateway, auth, billing | **The same** long random string in all three |
| `JWT_REFRESH_SECRET` | auth only | A **different** long random string |

Make a random secret with `openssl rand -hex 32`. Leave everything else as it is for local use.

**3. Start Redis** (a Docker container on `127.0.0.1:6379`)

```bash
npm run dev:redis
```

**4. Create the demo user and sample customers** (safe to run more than once)

```bash
npm run seed
```

**5. Start the backend** (gateway, auth, billing and worker together)

```bash
npm run dev
```

**6. Start the frontend** (in a second terminal)

```bash
npm run dev -w @billora/frontend
```

**7. Open http://localhost:3000** and log in with the [test login](#5-test-login).

> In local dev the browser only talks to `localhost:3000`. Next.js forwards `/api/*` and `/socket.io` to the gateway on port 4000.

### Run the whole stack in Docker instead

```bash
docker compose up -d --build
```

This needs the same `backend/<service>/.env` files, plus a root `.env` (copy `.env.example`). For local use, set `PUBLIC_WEB_URL=http://localhost:3000` and `NEXT_PUBLIC_API_URL=http://localhost:4000` in it.

### Useful commands

| Command | What it does |
|---|---|
| `npm run dev` | Start all backend services with hot reload |
| `npm run dev -w @billora/frontend` | Start the web app |
| `npm run seed` | Seed the demo user and sample customers |
| `npm run lint` | Lint the backend (`npm run lint -w @billora/frontend` for the web app) |
| `npm run typecheck` | Type-check every workspace |
| `npm test` | Run all tests |
| `npm run build` | Build every service and the web app |

---

## 5. Test login

| Email | Password |
|---|---|
| `demo@billora.app` | `Demo@12345` |

- The seed creates this user and some sample customers, so you can try the app straight away.
- **There is no sign-up page on purpose.** The task focuses on billing, so the app uses a seeded demo account.
- The seed runs with `npm run seed`, or automatically when a service starts with `SEED_DEMO=true`.
- After 5 wrong passwords, that email is locked for 15 minutes (`LOGIN_MAX_ATTEMPTS`, `LOGIN_LOCK_MINUTES`).

**Quick tour:** log in → **Customers** (add one) → **Invoices → New invoice** (add line items, watch the totals update) → save → a **toast pops up** and the **bell** count goes up → open the invoice → **Mark as paid** (the invoice is now locked for editing) → check the **Dashboard**.

---

## 6. API usage

All requests go through the gateway: `http://localhost:4000/api/...` locally, `https://candidate3-api.kabanitech.com/api/...` in production.

### Response format

Every endpoint returns the same shape:

```json
{ "success": true,  "data": { } }
{ "success": false, "error": { "code": "VALIDATION_ERROR", "message": "…", "details": { } } }
```

Status codes: `200/201` ok · `400` validation (with field errors) · `401` not logged in · `403` CSRF failed · `404` not found (or not yours) · `409` conflict (for example, editing a paid invoice) · `429` too many requests · `503` maintenance or service down.

### How to authenticate

**Browser:** login sets httpOnly cookies (`billora_token`, `billora_refresh`) and a CSRF token. The frontend sends the CSRF token as the `X-CSRF-Token` header on every write.

**Postman / curl:** use the `accessToken` from the login response as a Bearer token. Bearer requests don't need a CSRF token.

```bash
# 1. Log in
curl -s -X POST http://localhost:4000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"demo@billora.app","password":"Demo@12345"}'
# → data.accessToken, data.refreshToken, data.user

# 2. Use the token
TOKEN=<accessToken from step 1>
curl -s http://localhost:4000/api/billing/customers -H "Authorization: Bearer $TOKEN"

# 3. Create an invoice (prices are strings in rupees; the server stores paise)
curl -s -X POST http://localhost:4000/api/billing/invoices \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"customerId":"<customer id>","items":[{"description":"Website design","quantity":2,"unitPrice":"1250.50"}]}'
```

The access token lasts **15 minutes**. Get a new one with `POST /api/auth/refresh` (cookie, or `{"refreshToken":"…"}` in the body).

### Endpoints

**Auth**

| Method | Path | What it does |
|---|---|---|
| POST | `/api/auth/login` | Log in. Sets cookies, returns the user and tokens |
| POST | `/api/auth/refresh` | New access, refresh and CSRF tokens |
| POST | `/api/auth/logout` | Clears the auth cookies |
| GET | `/api/auth/me` | The current user |

**Billing** (login required)

| Method | Path | What it does |
|---|---|---|
| GET | `/api/billing/dashboard` | Totals (billed, paid, unpaid, overdue), last 6 months, top 5 customers, 5 recent invoices |
| GET | `/api/billing/customers?q=&page=&limit=` | Search and page through customers |
| POST | `/api/billing/customers` | Create a customer |
| GET | `/api/billing/customers/:id` | One customer with their latest invoices |
| PUT | `/api/billing/customers/:id` | Edit a customer |
| DELETE | `/api/billing/customers/:id` | Delete a customer **and** their invoices and notifications |
| GET | `/api/billing/customers/:id/summary` | Invoice counts and amounts for one customer |
| GET | `/api/billing/invoices?status=&q=&customerId=&page=&limit=` | Filter, search and page through invoices |
| POST | `/api/billing/invoices` | Create an invoice → adds a notification job to the queue |
| GET | `/api/billing/invoices/:id` | One invoice |
| PUT | `/api/billing/invoices/:id` | Edit an invoice (**unpaid only**, a paid one returns `409`) |
| DELETE | `/api/billing/invoices/:id` | Delete an invoice |
| PATCH | `/api/billing/invoices/:id/status` | Set `{ "status": "PAID" }` or `{ "status": "UNPAID" }` |
| PATCH | `/api/billing/invoices/:id/pay` | Mark as paid (shortcut) |
| GET | `/api/billing/notifications` | Latest 20 notifications + unread count |
| PATCH | `/api/billing/notifications/read-all` | Mark all as read |

**Lists:** `page` starts at 1, `limit` is 1–50 (default 10). The response includes `meta: { page, limit, total, totalPages }`. Search and paging always happen on the server.

**Health checks:** `GET /api/health` (gateway). Auth and billing also have `/health`, which reports the MongoDB and Redis status.

---

## 7. Queue processing (BullMQ)

Creating an invoice **never waits** for the notification. The work is split into two paths:

```
REQUEST PATH (Billing, fast)                BACKGROUND PATH (Worker)
1. User creates an invoice                  1. Worker picks up the "invoice.created" job
2. Billing validates and saves it           2. Checks the job data (zod)
3. Adds a job to Redis (max wait 3 s)       3. Builds the notification text
4. Replies 201 straight away                4. Saves it in MongoDB (no duplicates)
                                            5. Sends "notification:new" via Socket.IO
                                            6. Job done (or retried if something failed)
```

**How it stays reliable**

| Concern | How it's handled |
|---|---|
| **No duplicate jobs** | Each job has a fixed id, `invoice-created-<invoiceId>`, so BullMQ ignores a second add. |
| **No duplicate notifications** | The worker saves with a unique `dedupeKey`. A retry finds the existing record instead of creating a new one, and it re-sends only if the first send didn't finish. The browser also ignores ids it has already shown. |
| **Temporary errors** (for example, MongoDB down) | Retried **5 times** with exponential backoff: 2 s, 4 s, 8 s, 16 s. |
| **Bad job data** | Fails at once with no retries (`UnrecoverableError`) and stays in the failed list for inspection. |
| **Failed jobs** | Kept in Redis (`removeOnFail: false`) so they can be inspected. |
| **Redis is down** | The invoice is still saved and the API still returns 201. The response says `notificationQueued: false`, so you know that no notification will come. |
| **Worker is stopped** | Jobs wait in Redis. The worker processes them when it starts again. |
| **Shutdown** | On stop, the worker finishes its running jobs first (up to 10 s), then closes Redis and MongoDB cleanly. |
| **Logging** | Every job logs `active`, `completed` or `failed`, with the job id and attempt number. |

**Code:** producer in `backend/billing/src/queue/`. Worker in `backend/worker/src/`: `workers/` (reads the queue) → `processors/` (validates the job) → `services/` (saves the notification and sends it).

---

## 8. Real-time notifications (Socket.IO)

1. **Connect:** after login, the browser opens a Socket.IO connection to the gateway. It sends the same login cookie, or a token in `auth.token`.
2. **Authenticate:** the gateway checks the JWT during the handshake. A missing or bad token is rejected with `UNAUTHORIZED`.
3. **Private room:** the gateway puts the socket in the room `user:<userId>`. The client **cannot choose or join** any other room.
4. **Emit:** the worker publishes `notification:new` to that room through Redis (`@socket.io/redis-emitter`). The gateway's Redis adapter delivers it to that user's open tabs only. **Other users never receive it.**
5. **Show:** the frontend shows a toast ("Invoice created successfully · INV-0001 · Customer · ₹…"), raises the bell count, and refreshes the invoice and dashboard data.

**If the user is offline or the connection drops:**

- The notification is already saved in MongoDB, so it appears on the next page load.
- On every reconnect, the app fetches the notification list once to catch anything it missed.
- While the socket is disconnected, the app polls every 30 seconds as a backup.
- When the 15-minute access token expires, the socket refreshes the session once and reconnects.

**Event:** `notification:new` → `{ id, type: "INVOICE_CREATED", title, message, invoiceId, read, createdAt }`

---

## 9. Tests and code quality

```bash
npm run lint && npm run typecheck && npm test
```

| Area | What is tested |
|---|---|
| Money helpers | Exact paise maths (`0.1 + 0.2` cases), rounding, invalid input |
| Auth API | Login, me, refresh, logout, account lockout (in-memory MongoDB) |
| Billing API | Server-side totals, `409` on a paid invoice, `404` for another user's data, `400` validation, `401`, CSRF |
| Gateway | Proxy routing, request id, `503` maintenance, CORS, Socket.IO handshake auth, user isolation (user A's event never reaches user B) |
| Worker | Same job twice → one notification; bad data → no retry; Mongo error → retried; real Redis retry/backoff tests |

Tests that need Redis use `REDIS_TEST_URL` (for example `redis://localhost:6379/15`). Without it they are skipped, not passed.

**End-to-end smoke test** (against a running stack): `node scripts/smoke-test.mjs`. It checks health, login, creating a customer and an invoice, and that the live notification arrives.

---

## 10. Deployment

**Production:** one Linux server running Docker Compose, behind Nginx with HTTPS.

```
https://candidate3.kabanitech.com      → Nginx → web      (127.0.0.1:3000)
https://candidate3-api.kabanitech.com  → Nginx → gateway  (127.0.0.1:4000)   /api/*  +  /socket.io (WebSocket)
```

- **Docker:** each app has a multi-stage `Dockerfile` (Node 24 Alpine, non-root user, health check). `docker-compose.yml` runs web, gateway, auth, billing, worker and Redis (with a data volume, so jobs survive restarts).
- **Only Nginx is public.** Web and gateway listen on `127.0.0.1` only. Auth, billing, worker and Redis are internal to the Docker network.
- **HTTPS:** Let's Encrypt certificate via certbot. HTTP redirects to HTTPS.
- **Secrets** live only on the server, in `backend/<service>/.env`. Only `.env.example` files are in git.
- **MongoDB:** Atlas, with the server IP allow-listed.

### CI/CD (GitHub Actions)

| Workflow | When | Steps |
|---|---|---|
| `ci.yml` | Every pull request and push to `main` | Install → lint → typecheck → tests (real Redis + in-memory MongoDB) → build → `npm audit` → build all Docker images → start the full stack and run the smoke test → restart and check the data is still there |
| `deploy.yml` | Only after CI **passes** on `main` | SSH to the server → `scripts/deploy.sh <commit>` (checks out the commit, `docker compose up -d --build`, waits until healthy, **rolls back automatically** if it fails) → smoke test against the live site |

Required GitHub secrets: `SERVER_HOST`, `SERVER_USER`, `SERVER_SSH_KEY`, `SERVER_KNOWN_HOSTS`.

**Full server guide:** [docs/PRODUCTION_SETUP.md](docs/PRODUCTION_SETUP.md) covers server setup, DNS, SSL, env files, logs, restarts, troubleshooting, backup and rollback.

**Handy server commands**

```bash
docker compose ps                    # status and health of every container
docker compose logs -f worker        # watch jobs being processed
docker compose restart               # restart everything (data is kept)
```

---

## 11. Incomplete features and known limitations

These are honest gaps, kept out on purpose to stay within the time limit:

| Item | Status / reason |
|---|---|
| **User sign-up** | Not built. The app uses the seeded demo account. |
| **Notifications page** | Shows only the latest 20, and "mark as read" works for **all at once**. Paging and marking a single one as read are not built yet. |
| **Notification when Redis is down** | If Redis is unavailable at the moment an invoice is created, the invoice is saved but **no notification is sent** (the response says `notificationQueued: false`). The fix would be the *outbox pattern*: save the job in MongoDB together with the invoice and send it later. |
| **Logout on other devices** | Tokens are stateless JWTs. An old refresh token stays valid until it expires (7 days). Real revocation would need a token version stored in the database. |
| **Invoice PDF** | No server-side PDF export. The invoice page has a **Print** button with a print-friendly layout (choose "Save as PDF" in the print dialog). |
| **Taxes / discounts** | Invoices have line items, subtotal and total only. There is no GST or discount calculation. |
| **Multi-currency** | Rupees (₹) only. |
