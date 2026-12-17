import jwt from 'jsonwebtoken';
import type { AuthUser } from '../lib/types';

/** Access token: carries the user, verified by every service with JWT_SECRET. */
interface AccessTokenPayload {
  sub: string;
  email: string;
  name: string;
}

/** Refresh token: only the user id, signed with the auth-only JWT_REFRESH_SECRET. */
interface RefreshTokenPayload {
  sub: string;
  type: 'refresh';
}

/** `expiresInSeconds` comes from env (`JWT_ACCESS_EXPIRES_IN`, already parsed to seconds). */
export function signAccessToken(user: AuthUser, secret: string, expiresInSeconds: number): string {
  const payload: AccessTokenPayload = { sub: user.id, email: user.email, name: user.name };
  return jwt.sign(payload, secret, { algorithm: 'HS256', expiresIn: expiresInSeconds });
}

/** Returns the user inside a valid access token, or `null` if it is missing/invalid/expired. */
export function verifyAccessToken(token: string, secret: string): AuthUser | null {
  try {
    const payload = jwt.verify(token, secret, { algorithms: ['HS256'] }) as AccessTokenPayload;
    return { id: payload.sub, email: payload.email, name: payload.name };
  } catch {
    return null;
  }
}

export function signRefreshToken(userId: string, secret: string, expiresInSeconds: number): string {
  const payload: RefreshTokenPayload = { sub: userId, type: 'refresh' };
  return jwt.sign(payload, secret, { algorithm: 'HS256', expiresIn: expiresInSeconds });
}

/** Returns the user id inside a valid refresh token, or `null` if it is invalid/expired. */
export function verifyRefreshToken(token: string, secret: string): string | null {
  try {
    const payload = jwt.verify(token, secret, { algorithms: ['HS256'] }) as RefreshTokenPayload;
    return payload.type === 'refresh' ? payload.sub : null;
  } catch {
    return null;
  }
}
