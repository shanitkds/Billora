import { createRateLimiter } from '../lib/middlewares/rateLimit';

/**
 * Max 60 writes per user per minute – put on every POST/PUT/PATCH route.
 * Every created invoice enqueues a job, so this keeps one account from
 * flooding the queue and the worker. (Reads are limited per IP by the gateway.)
 */
export const writeLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  limit: 60,
  keyBy: (req) => (req.user ? `user:${req.user.id}` : `ip:${req.ip}`),
  message: 'You are making changes too quickly. Please wait a moment and try again.',
});
