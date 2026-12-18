# Billora – Frontend

The Next.js 16 web app for Billora (App Router, Tailwind CSS v4, TanStack Query, Redux Toolkit).

**Full documentation (setup, architecture, API, queue, Socket.IO, deployment): see the [main README](../README.md).**

## Run it

```bash
cp .env.example .env.local        # leave NEXT_PUBLIC_API_URL empty for local dev
npm run dev -w @billora/frontend  # from the repo root → http://localhost:3000
```

The backend (`npm run dev` at the repo root) and Redis must be running. In dev, Next.js forwards `/api/*` and `/socket.io` to the gateway at `GATEWAY_URL` (default `http://localhost:4000`).

## Where things live

| Folder | Contents |
|---|---|
| `app/` | Routes: `(auth)/login`, `(app)/dashboard`, `customers`, `invoices`, `notifications` |
| `src/components/` | `ui/` (Button, Modal, Table…) and `layout/` (Sidebar, Topbar, NotificationBell…) |
| `src/features/` | One folder per area, with its query hooks (`api.ts`), components and form schemas |
| `src/api/` | The only HTTP client: CSRF header, shared token refresh, error messages |
| `src/services/` | One file per API area (`invoiceService`, `customerService`…) |
| `src/store/` | Redux Toolkit, for client-only state (user, sidebar, theme) |
| `src/providers/` | Query, Auth, Toast and Socket providers |
| `proxy.ts` | Fast route protection (Next 16's name for `middleware.ts`) |

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Dev server |
| `npm run build` / `npm start` | Production build / serve |
| `npm run lint` | ESLint |
| `npm run typecheck` | Generates the route types (`next typegen`), then runs `tsc` |
