import type { RequestHandler } from 'express';
import { ERROR_CODES } from '../../constants/errorCodes';
import { sendError } from '../../utils/ApiResponse';

interface MaintenanceOptions {
  enabled: boolean;
  /** Seconds the client should wait before retrying. */
  retryAfterSeconds?: number;
}

/**
 * When the maintenance flag is on, every request gets 503 + `Retry-After`
 * (register it AFTER /health so health checks keep passing).
 * When the flag is off it is a no-op.
 */
export function createMaintenanceMode({
  enabled,
  retryAfterSeconds = 300,
}: MaintenanceOptions): RequestHandler {
  return (_req, res, next) => {
    if (!enabled) {
      next();
      return;
    }
    res.setHeader('Retry-After', String(retryAfterSeconds));
    sendError(
      res,
      503,
      ERROR_CODES.MAINTENANCE,
      'Billora is under scheduled maintenance. Please try again in a few minutes.',
    );
  };
}
