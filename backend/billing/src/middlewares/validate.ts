import type { RequestHandler } from 'express';
import type { ZodType } from 'zod';
import { httpErrors, zodErrorDetails } from '../utils/ApiError';

export type RequestSource = 'body' | 'query' | 'params';

/**
 * Validates (and transforms) one part of the request with a zod schema:
 *   router.post('/login', loginLimiter, validate(loginSchema), authController.login)
 *   router.get('/invoices', validate(invoiceListQuerySchema, 'query'), invoiceController.list)
 *
 * On success the parsed value REPLACES the raw one, so controllers get clean,
 * typed data (e.g. prices already converted to paise). On failure → 400 with
 * every field error of that part.
 */
// The handler is loosely typed so it can sit in front of controllers that
// declare precise `Request<Params, unknown, Body, Query>` types.
export function validate(
  schema: ZodType,
  source: RequestSource = 'body',
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
): RequestHandler<any, any, any, any> {
  return (req, _res, next) => {
    const result = schema.safeParse(req[source]);

    if (!result.success) {
      next(httpErrors.validation(zodErrorDetails(result.error)));
      return;
    }

    // Express 5 exposes `req.query` as a getter, so it is redefined instead of assigned.
    if (source === 'query') {
      Object.defineProperty(req, 'query', {
        value: result.data,
        writable: true,
        enumerable: true,
        configurable: true,
      });
    } else {
      req[source] = result.data;
    }
    next();
  };
}
