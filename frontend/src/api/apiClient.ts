/**
 * Central API request handler. Every frontend call to the gateway (`/api/*`) goes through here.
 *
 * Flow of one request:
 *  1. send it (cookies included, CSRF header on writes)
 *  2. success → return `{ data, meta }`
 *  3. 403 CSRF_INVALID → get a new CSRF token, retry once
 *  4. 401 → refresh the session, retry once; if refresh fails → /login
 *  5. anything else → throw ApiError
 */

import type { PaginationMeta } from '../services/types';
import {
  getCsrfToken,
  redirectToLogin,
  refreshCsrfToken,
  refreshSession,
  rememberCsrfToken,
} from './authManager';
import { API_BASE } from './config';
import { networkError, toApiError } from './errors';

type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
type Query = Record<string, string | number | undefined>;

export interface RequestOptions {
  method?: Method;
  body?: unknown;
  query?: Query;
  /** Don't try to refresh on 401 (login/logout use this). */
  skipAuth?: boolean;
}

export interface ApiResult<T> {
  data: T;
  meta?: PaginationMeta;
}

function buildUrl(path: string, query: Query = {}): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== '') params.set(key, String(value));
  }
  const search = params.toString();
  return search ? `${API_BASE}${path}?${search}` : `${API_BASE}${path}`;
}

async function send(path: string, options: RequestOptions): Promise<Response> {
  const method = options.method ?? 'GET';
  const headers: Record<string, string> = { Accept: 'application/json' };

  if (options.body !== undefined) headers['Content-Type'] = 'application/json';
  if (method !== 'GET') {
    const csrf = getCsrfToken();
    if (csrf) headers['X-CSRF-Token'] = csrf;
  }

  try {
    return await fetch(buildUrl(path, options.query), {
      method,
      headers,
      credentials: 'include',
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
    });
  } catch {
    throw networkError();
  }
}

export async function request<T>(path: string, options: RequestOptions = {}): Promise<ApiResult<T>> {
  let res = await send(path, options);
  let body = await res.json().catch(() => null);

  if (!res.ok && !options.skipAuth) {
    if (res.status === 403 && body?.error?.code === 'CSRF_INVALID') {
      await refreshCsrfToken();
      res = await send(path, options);
      body = await res.json().catch(() => null);
    } else if (res.status === 401) {
      if (!(await refreshSession())) {
        redirectToLogin();
        throw toApiError(res.status, body);
      }
      res = await send(path, options);
      body = await res.json().catch(() => null);
    }
  }

  if (!res.ok || !body?.success) throw toApiError(res.status, body);
  // login / refresh / me return the CSRF token (needed when the API is on another origin).
  rememberCsrfToken(body.data?.csrfToken);
  return { data: body.data as T, meta: body.meta };
}

/** Short helpers used by the services: `api.get('/billing/customers', { q })`. */
export const api = {
  get: <T>(path: string, query?: Query, options?: RequestOptions) =>
    request<T>(path, { ...options, query }),
  post: <T>(path: string, body?: unknown, options?: RequestOptions) =>
    request<T>(path, { ...options, method: 'POST', body }),
  put: <T>(path: string, body?: unknown, options?: RequestOptions) =>
    request<T>(path, { ...options, method: 'PUT', body }),
  patch: <T>(path: string, body?: unknown, options?: RequestOptions) =>
    request<T>(path, { ...options, method: 'PATCH', body }),
  delete: <T>(path: string, options?: RequestOptions) =>
    request<T>(path, { ...options, method: 'DELETE' }),
};
