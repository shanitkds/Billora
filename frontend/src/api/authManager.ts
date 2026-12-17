/**
 * Authentication helpers used by apiClient.
 * Tokens live in httpOnly cookies set by the server, so the browser only needs to:
 *  - read the CSRF cookie for writes,
 *  - refresh the session when the access token expires,
 *  - re-issue the CSRF token when it is stale,
 *  - send the user to /login when the session is gone.
 *
 * These use plain `fetch` (not apiClient) so a failing refresh can never loop.
 */

const API_BASE = '/api';
const CSRF_COOKIE = 'billora_csrf';

/** The CSRF token the server stored in a readable cookie. */
export function getCsrfToken(): string | undefined {
  if (typeof document === 'undefined') return undefined;
  const cookie = document.cookie.split('; ').find((part) => part.startsWith(`${CSRF_COOKIE}=`));
  return cookie ? decodeURIComponent(cookie.slice(CSRF_COOKIE.length + 1)) : undefined;
}

/** One refresh at a time: parallel 401s all wait for the same request. */
let refreshing: Promise<boolean> | null = null;

/** Gets new access/refresh/CSRF cookies. Resolves `true` when the session is still valid. */
export function refreshSession(): Promise<boolean> {
  if (!refreshing) {
    refreshing = fetch(`${API_BASE}/auth/refresh`, { method: 'POST', credentials: 'include' })
      .then((res) => res.ok)
      .catch(() => false)
      .finally(() => {
        refreshing = null;
      });
  }
  return refreshing;
}

/** `/auth/me` re-issues the CSRF cookie. */
export async function refreshCsrfToken(): Promise<void> {
  await fetch(`${API_BASE}/auth/me`, { credentials: 'include' }).catch(() => undefined);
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
