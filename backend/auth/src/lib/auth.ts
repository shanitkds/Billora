import type { Request } from 'express';
import { AUTH_COOKIE_NAME } from './constants';
import type { AuthUser } from './types';
import { httpErrors } from '../utils/ApiError';

/** How the request proved its identity. Bearer requests are not CSRF-prone. */
export type AuthMethod = 'cookie' | 'bearer';

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      /** Set by the `authenticate` middleware after the JWT is verified. */
      user?: AuthUser;
      authMethod?: AuthMethod;
    }
  }
}

/** Reads a cookie value from a raw `Cookie` header (used by Socket.IO handshakes). */
export function readCookie(cookieHeader: string | undefined, name: string): string | undefined {
  if (!cookieHeader) return undefined;
  for (const part of cookieHeader.split(';')) {
    const [key, ...rest] = part.trim().split('=');
    if (key === name) return decodeURIComponent(rest.join('='));
  }
  return undefined;
}

/** Token from the httpOnly cookie (browser) or `Authorization: Bearer` (API clients). */
export function extractToken(req: Request): { token: string; method: AuthMethod } | null {
  const fromCookie = (req.cookies as Record<string, string> | undefined)?.[AUTH_COOKIE_NAME];
  if (fromCookie) return { token: fromCookie, method: 'cookie' };

  const header = req.headers.authorization;
  if (header?.startsWith('Bearer ')) {
    return { token: header.slice('Bearer '.length).trim(), method: 'bearer' };
  }

  return null;
}

/** The authenticated user of a request that passed `authenticate`. */
export function getAuthUser(req: { user?: AuthUser }): AuthUser {
  if (!req.user) throw httpErrors.unauthorized();
  return req.user;
}
