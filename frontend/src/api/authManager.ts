/**
 * Authentication helpers used by apiClient.
 * Tokens live in httpOnly cookies set by the server, so the browser only needs to:
 *  - know the CSRF token for writes,
 *  - refresh the session when the access token expires,
 *  - re-issue the CSRF token when it is stale,
 *  - send the user to /login when the session is gone.
 *
 * These use plain `fetch` (not apiClient) so a failing refresh can never loop.
 */

import { API_BASE } from './config';

const CSRF_COOKIE = 'billora_csrf';

/**
 * The CSRF token from the last login/refresh/me response. Needed when the API is on
 * another origin: its `billora_csrf` cookie is then not readable from this site.
 */
let csrfFromResponse: string | undefined;

export function rememberCsrfToken(token: unknown): void {
  if (typeof token === 'string' && token) csrfFromResponse = token;
}

export function forgetCsrfToken(): void {
  csrfFromResponse = undefined;
}

/** The readable CSRF cookie (same origin), else the token from the last auth response. */
export function getCsrfToken(): string | undefined {
  if (typeof document === 'undefined') return undefined;
  const cookie = document.cookie.split('; ').find((part) => part.startsWith(`${CSRF_COOKIE}=`));
  return cookie ? decodeURIComponent(cookie.slice(CSRF_COOKIE.length + 1)) : csrfFromResponse;
}

/** Stores the CSRF token from an auth response body. Returns whether the response was OK. */
async function captureCsrf(res: Response): Promise<boolean> {
  if (!res.ok) return false;
  const body = await res.json().catch(() => null);
  rememberCsrfToken(body?.data?.csrfToken);
  return true;
}

/** One refresh at a time: parallel 401s all wait for the same request. */
let refreshing: Promise<boolean> | null = null;

/** Gets new access/refresh/CSRF cookies. Resolves `true` when the session is still valid. */
export function refreshSession(): Promise<boolean> {
  if (!refreshing) {
    refreshing = fetch(`${API_BASE}/auth/refresh`, { method: 'POST', credentials: 'include' })
      .then(captureCsrf)
      .catch(() => false)
      .finally(() => {
        refreshing = null;
      });
  }
  return refreshing;
}

/** `/auth/me` re-issues the CSRF token (cookie + response body). */
export async function refreshCsrfToken(): Promise<void> {
  await fetch(`${API_BASE}/auth/me`, { credentials: 'include' })
    .then(captureCsrf)
    .catch(() => undefined);
}

/** `?reason=expired` lets the login page show a "session expired" toast after the full reload. */
export function redirectToLogin(): void {
  if (typeof window !== 'undefined' && window.location.pathname !== '/login') {
    const next = encodeURIComponent(window.location.pathname + window.location.search);
    // Outside React there is no router; a full load also clears all cached user data.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.assign(`/login?reason=expired&next=${next}`);
  }
}
