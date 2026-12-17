import { createRateLimiter } from '../lib/middlewares/rateLimit';

/** General abuse protection for the whole API: 300 requests per minute per IP. */
export const apiLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  limit: 300,
  message: 'Too many requests. Please slow down and try again shortly.',
});

/**
 * Brute-force protection per IP: 10 FAILED logins per 15 minutes.
 * (The auth service also limits per email account.)
 */
export const loginLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  onlyFailures: true,
  message: 'Too many login attempts. Please wait a few minutes and try again.',
});
