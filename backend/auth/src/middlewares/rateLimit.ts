import { env } from '../config/env';
import { createRateLimiter } from '../lib/middlewares/rateLimit';

/**
 * Account brute-force protection: max LOGIN_MAX_ATTEMPTS FAILED logins per email
 * in LOGIN_LOCK_MINUTES (defaults: 5 in 15 minutes).
 * (The gateway separately limits by IP; this one stops an attacker who rotates IPs
 * against a single account.)
 */
export const loginLimiter = createRateLimiter({
  windowMs: env.LOGIN_LOCK_MINUTES * 60 * 1000,
  limit: env.LOGIN_MAX_ATTEMPTS,
  onlyFailures: true,
  keyBy: (req) => {
    const email = (req.body as { email?: unknown } | undefined)?.email;
    return typeof email === 'string' ? `email:${email.trim().toLowerCase()}` : `ip:${req.ip}`;
  },
  message: `Too many failed sign-in attempts for this account. Please wait ${env.LOGIN_LOCK_MINUTES} minutes.`,
});
