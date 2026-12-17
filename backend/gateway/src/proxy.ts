import { ERROR_CODES } from './constants/errorCodes';
import type { ApiFailure } from './lib/types';
import { errorText, type Logger } from './lib/logger';
import type { ServerResponse } from 'node:http';
import { createProxyMiddleware } from 'http-proxy-middleware';

/**
 * Forwards requests to a backend service. Mounted with `app.use('/api/auth', …)`
 * so `/api/auth/login` reaches the auth service as `/login`.
 * If the service is down, the client gets a clean 503 JSON response.
 */
export function createServiceProxy(serviceName: string, target: string, logger: Logger) {
  return createProxyMiddleware({
    target,
    changeOrigin: true,
    xfwd: true, // adds X-Forwarded-For / -Proto headers
    proxyTimeout: 15_000,
    on: {
      error: (err, _req, res) => {
        logger.error({ err: errorText(err), service: serviceName }, 'Upstream service unavailable');

        const response = res as ServerResponse;
        if (typeof response.writeHead !== 'function' || response.headersSent) return;

        const body: ApiFailure = {
          success: false,
          error: {
            code: ERROR_CODES.SERVICE_UNAVAILABLE,
            message: 'Service is temporarily unavailable. Please try again shortly.',
          },
        };
        response.writeHead(503, { 'Content-Type': 'application/json' });
        response.end(JSON.stringify(body));
      },
    },
  });
}
