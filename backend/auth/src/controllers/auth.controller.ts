import { REFRESH_COOKIE_NAME } from '../lib/constants';
import type { LoginInput, RefreshInput } from '../validators/auth.validator';
import { getAuthUser } from '../lib/auth';
import { sendOk } from '../utils/ApiResponse';
import { clearSessionCookies, setCsrfCookie, setSessionCookies } from '../utils/authCookies';
import type { Request, Response } from 'express';
import { env } from '../config';
import * as authService from '../services/auth.service';

/** Body is already validated by `validate(loginSchema)`. */
export async function login(req: Request<object, unknown, LoginInput>, res: Response) {
  const user = await authService.login(req.body);
  const tokens = authService.issueTokens(user);
  const csrfToken = setSessionCookies(res, user.id, tokens);

  // Tokens are also returned for API clients (Postman/curl) that use a Bearer header.
  sendOk(res, { user, ...tokens, csrfToken, expiresIn: env.JWT_ACCESS_EXPIRES_IN });
}

/** New access + refresh tokens from the refresh cookie (browser) or body (API clients). */
export async function refresh(req: Request<object, unknown, RefreshInput>, res: Response) {
  const fromCookie = (req.cookies as Record<string, string> | undefined)?.[REFRESH_COOKIE_NAME];
  const refreshToken = fromCookie ?? req.body?.refreshToken;

  try {
    const { user, tokens } = await authService.refresh(refreshToken);
    const csrfToken = setSessionCookies(res, user.id, tokens);
    sendOk(res, { user, ...tokens, csrfToken, expiresIn: env.JWT_ACCESS_EXPIRES_IN });
  } catch (error) {
    clearSessionCookies(res); // a dead session leaves no stale cookies behind
    throw error;
  }
}

export function logout(_req: Request, res: Response) {
  clearSessionCookies(res);
  sendOk(res, { loggedOut: true });
}

/** Current user. Also refreshes the CSRF cookie (e.g. after it expired or was cleared). */
export async function me(req: Request, res: Response) {
  const user = await authService.getUserById(getAuthUser(req).id);
  const csrfToken = setCsrfCookie(res, user.id);
  sendOk(res, { user, csrfToken });
}
