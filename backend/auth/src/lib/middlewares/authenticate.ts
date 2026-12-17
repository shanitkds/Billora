import type { RequestHandler } from 'express';
import { extractToken } from '../auth';
import { verifyAccessToken } from '../../utils/tokens';
import { httpErrors } from '../../utils/ApiError';

/**
 * Rejects the request with 401 unless it carries a valid JWT
 * (httpOnly cookie from the browser, or `Authorization: Bearer` from API clients).
 * On success sets `req.user` and `req.authMethod`.
 */
export function createAuthenticate(jwtSecret: string): RequestHandler {
  return (req, _res, next) => {
    const credentials = extractToken(req);
    const user = credentials ? verifyAccessToken(credentials.token, jwtSecret) : null;

    if (!credentials || !user) {
      next(httpErrors.unauthorized('Your session has expired. Please sign in again.'));
      return;
    }

    req.user = user;
    req.authMethod = credentials.method;
    next();
  };
}
