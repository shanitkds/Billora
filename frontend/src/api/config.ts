/**
 * Where the browser finds the API gateway.
 *
 *  - Dev: `NEXT_PUBLIC_API_URL` is empty → same origin. Next rewrites `/api/*` and
 *    `/socket.io` to the gateway (next.config.ts).
 *  - Production: `NEXT_PUBLIC_API_URL=https://candidate3-api.kabanitech.com` → the
 *    browser calls the API domain directly (CORS + credentialed cookies).
 *
 * NEXT_PUBLIC_* values are inlined at build time and visible to everyone: only a public URL here.
 */
export const API_ORIGIN = (process.env.NEXT_PUBLIC_API_URL ?? '').trim().replace(/\/+$/, '');

/** Base for every REST call, e.g. `${API_BASE}/auth/me`. */
export const API_BASE = `${API_ORIGIN}/api`;

/** True when the API lives on another origin (its cookies are then invisible to this site's JS). */
export const IS_CROSS_ORIGIN_API = API_ORIGIN !== '';
