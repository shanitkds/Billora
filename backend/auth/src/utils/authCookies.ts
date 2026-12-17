import type { Response } from 'express';
import { AUTH_COOKIE_NAME, CSRF_COOKIE_NAME, REFRESH_COOKIE_NAME } from '../lib/constants';
import { createCsrfToken } from '../lib/middlewares/csrf';
import { accessCookie, csrfCookie, env, refreshCookie } from '../config';

/**
 * The ONLY place that sets or clears auth cookies.
 * Each cookie's lifetime matches its token's `exp`, both read from env.
 */

const SECOND_MS = 1000;

export interface SessionTokens {
  accessToken: string;
  refreshToken: string;
}

/** Sets a fresh CSRF cookie for the user and returns its value. Lives as long as the session. */
export function setCsrfCookie(res: Response, userId: string): string {
  const csrfToken = createCsrfToken(userId, env.JWT_SECRET);
  res.cookie(CSRF_COOKIE_NAME, csrfToken, {
    ...csrfCookie,
    maxAge: env.JWT_REFRESH_EXPIRES_IN * SECOND_MS,
  });
  return csrfToken;
}

/** Login and refresh: sets the access, refresh and CSRF cookies. Returns the CSRF token. */
export function setSessionCookies(res: Response, userId: string, tokens: SessionTokens): string {
  res.cookie(AUTH_COOKIE_NAME, tokens.accessToken, {
    ...accessCookie,
    maxAge: env.JWT_ACCESS_EXPIRES_IN * SECOND_MS,
  });
  res.cookie(REFRESH_COOKIE_NAME, tokens.refreshToken, {
    ...refreshCookie,
    maxAge: env.JWT_REFRESH_EXPIRES_IN * SECOND_MS,
  });
  return setCsrfCookie(res, userId);
}

/** Logout (and a failed refresh): removes every auth cookie. */
export function clearSessionCookies(res: Response): void {
  res.clearCookie(AUTH_COOKIE_NAME, accessCookie);
  res.clearCookie(REFRESH_COOKIE_NAME, refreshCookie);
  res.clearCookie(CSRF_COOKIE_NAME, csrfCookie);
}
