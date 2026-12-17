import type { ErrorRequestHandler } from 'express';
import { ZodError } from 'zod';
import { ERROR_CODES } from '../../constants/errorCodes';
import { ApiError, zodErrorDetails } from '../../utils/ApiError';
import { sendError } from '../../utils/ApiResponse';
import type { Logger } from '../logger';

interface KnownErrorShape {
  code?: number;
  type?: string;
  keyValue?: Record<string, unknown>;
}

/**
 * The last middleware: converts every error into the standard JSON envelope.
 * Express 5 forwards rejected async handlers here automatically.
 *  - ApiError             → its own status/code (expected errors)
 *  - ZodError             → 400 with field details
 *  - malformed JSON body  → 400
 *  - Mongo duplicate key  → 409
 *  - anything else        → logged, 500 with a safe message (no stack traces leak)
 */
export function createErrorHandler(logger: Logger): ErrorRequestHandler {
  return (err: unknown, _req, res, _next) => {
    if (err instanceof ApiError) {
      sendError(res, err.status, err.code, err.message, err.details);
      return;
    }

    if (err instanceof ZodError) {
      sendError(
        res,
        400,
        ERROR_CODES.VALIDATION_ERROR,
        'Please check the highlighted fields',
        zodErrorDetails(err),
      );
      return;
    }

    const known = (err ?? {}) as KnownErrorShape;

    if (known.type === 'entity.parse.failed') {
      sendError(res, 400, ERROR_CODES.BAD_REQUEST, 'Request body is not valid JSON');
      return;
    }

    if (known.type === 'entity.too.large') {
      sendError(res, 413, ERROR_CODES.BAD_REQUEST, 'Request body is too large');
      return;
    }

    if (known.code === 11000) {
      const field = Object.keys(known.keyValue ?? {}).at(-1) ?? 'value';
      sendError(res, 409, ERROR_CODES.CONFLICT, `A record with this ${field} already exists`, {
        [field]: [`This ${field} is already in use`],
      });
      return;
    }

    logger.error({ err }, 'Unhandled error');
    sendError(res, 500, ERROR_CODES.INTERNAL_ERROR, 'Something went wrong. Please try again.');
  };
}
