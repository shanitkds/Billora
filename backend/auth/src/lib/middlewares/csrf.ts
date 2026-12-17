import type { RequestHandler } from 'express';
import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { CSRF_COOKIE_NAME, CSRF_HEADER_NAME } from '../constants';
import { ERROR_CODES } from '../../constants/errorCodes';
import { ApiError } from '../../utils/ApiError';

/**
 * CSRF protection – "signed double-submit cookie".
 *
 * Why: the JWT lives in a cookie, which the browser attaches automatically, so
 * another site could try to make the user's browser send a write request.
 *
 * How:
 *  1. At login the auth service sets a READABLE cookie `billora_csrf`
 *     = "<nonce>.<HMAC(userId.nonce)>".
 *  2. The frontend copies it into the `X-CSRF-Token` header on writes.
 *  3. This middleware requires header === cookie AND a valid signature for
 *     the logged-in user. Another site can't read our cookie, so it can't
 *     produce the header.
 * Requests authenticated with a Bearer token are skipped (browsers never
 * attach Bearer headers on their own).
 */

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

function sign(userId: string, nonce: string, secret: string): string {
  return createHmac('sha256', secret).update(`${userId}.${nonce}`).digest('hex');
}

export function createCsrfToken(userId: string, secret: string): string {
  const nonce = randomBytes(16).toString('hex');
  return `${nonce}.${sign(userId, nonce, secret)}`;
}

export function isValidCsrfToken(token: string, userId: string, secret: string): boolean {
  const [nonce, signature] = token.split('.');
  if (!nonce || !signature) return false;

  const expected = Buffer.from(sign(userId, nonce, secret));
  const actual = Buffer.from(signature);
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

/** Must run AFTER `authenticate` (needs `req.user` and `req.authMethod`). */
export function createCsrfProtection(secret: string): RequestHandler {
  return (req, _res, next) => {
    if (SAFE_METHODS.has(req.method) || req.authMethod === 'bearer') {
      next();
      return;
    }

    const header = req.get(CSRF_HEADER_NAME);
    const cookie = (req.cookies as Record<string, string> | undefined)?.[CSRF_COOKIE_NAME];
    const valid =
      !!req.user && !!header && header === cookie && isValidCsrfToken(header, req.user.id, secret);

    if (!valid) {
      next(
        new ApiError(
          403,
          ERROR_CODES.CSRF_INVALID,
          'Security check failed. Please refresh the page and try again.',
        ),
      );
      return;
    }
    next();
  };
}
