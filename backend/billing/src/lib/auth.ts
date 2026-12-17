import type { Request } from 'express';
import jwt, { type SignOptions } from 'jsonwebtoken';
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

interface TokenPayload {
  sub: string;
  email: string;
  name: string;
}

export function signAccessToken(user: AuthUser, secret: string, expiresIn: string): string {
  const payload: TokenPayload = { sub: user.id, email: user.email, name: user.name };
  return jwt.sign(payload, secret, {
    algorithm: 'HS256',
    expiresIn: expiresIn as SignOptions['expiresIn'],
  });
}

/** Returns the user inside a valid token, or `null` if it is missing/invalid/expired. */
export function verifyAccessToken(token: string, secret: string): AuthUser | null {
  try {
    const payload = jwt.verify(token, secret, { algorithms: ['HS256'] }) as TokenPayload;
    return { id: payload.sub, email: payload.email, name: payload.name };
  } catch {
    return null;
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
