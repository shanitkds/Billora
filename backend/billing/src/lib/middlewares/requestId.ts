import type { RequestHandler } from 'express';
import { randomUUID } from 'node:crypto';
import { REQUEST_ID_HEADER } from '../constants';

/** Only accept ids that look safe to log (no spaces, no huge strings). */
const VALID_ID = /^[\w-]{8,100}$/;

/**
 * Gives every request an id:
 *  - gateway: creates a new one (`trustIncoming: false` – never trust the browser)
 *  - services: reuse the id the gateway forwarded, so one request can be
 *    followed through gateway → auth/billing logs.
 * The id is put on the request headers (forwarded by the proxy) and the response.
 */
export function createRequestId({ trustIncoming }: { trustIncoming: boolean }): RequestHandler {
  return (req, res, next) => {
    const incoming = req.headers[REQUEST_ID_HEADER];
    const id =
      trustIncoming && typeof incoming === 'string' && VALID_ID.test(incoming)
        ? incoming
        : randomUUID();

    req.headers[REQUEST_ID_HEADER] = id;
    res.setHeader(REQUEST_ID_HEADER, id);
    next();
  };
}
