import type { Request } from 'express';
import rateLimit from 'express-rate-limit';
import { ERROR_CODES } from '../../constants/errorCodes';
import { sendError } from '../../utils/ApiResponse';

interface RateLimiterOptions {
  /** Time window in milliseconds. */
  windowMs: number;
  /** Max requests per key in the window. */
  limit: number;
  /** Message shown to the user when the limit is hit. */
  message: string;
  /** What to count by (default: client IP). E.g. email, user id. */
  keyBy?: (req: Request) => string;
  /** Count only failed requests (status >= 400) – for login protection. */
  onlyFailures?: boolean;
  /** Skip some requests entirely (e.g. GETs). */
  skip?: (req: Request) => boolean;
}

/**
 * Wraps express-rate-limit so every service gets the same behaviour:
 * standard `RateLimit-*` headers and a 429 in our JSON envelope.
 * (In-memory store: fine for one instance per service; use a Redis store to scale out.)
 */
export function createRateLimiter(options: RateLimiterOptions) {
  return rateLimit({
    windowMs: options.windowMs,
    limit: options.limit,
    skipSuccessfulRequests: options.onlyFailures ?? false,
    skip: options.skip,
    keyGenerator: options.keyBy,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    handler: (_req, res) => sendError(res, 429, ERROR_CODES.RATE_LIMITED, options.message),
  });
}
