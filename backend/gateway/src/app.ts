import { sendOk } from './utils/ApiResponse';
import { createHttpLogger } from './lib/logger';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { corsOptions, env, logger } from './config';
import { errorHandler } from './middlewares/errorHandler';
import { maintenance } from './middlewares/maintenance';
import { notFound } from './middlewares/notFound';
import { apiLimiter, loginLimiter } from './middlewares/rateLimit';
import { requestId } from './middlewares/requestId';
import { createServiceProxy } from './proxy';

/**
 * The gateway's middleware chain, top to bottom. It does NOT parse request
 * bodies – they are streamed untouched to the services, which validate them.
 */
export function createGatewayApp() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1); // behind Nginx in production → real client IP for rate limiting

  app.use(requestId);
  app.use(createHttpLogger(logger));
  // The web app is on a sibling subdomain (same site), so it may read API responses.
  app.use(helmet({ crossOriginResourcePolicy: { policy: 'same-site' } }));
  app.use(cors(corsOptions));

  app.get('/api/health', (_req, res) => sendOk(res, { status: 'ok', service: 'gateway' }));
  app.use(maintenance); // after /health so health checks still pass

  app.use('/api', apiLimiter);
  app.use('/api/auth/login', loginLimiter);

  // Routing table: every frontend request goes through here.
  app.use('/api/auth', createServiceProxy('auth', env.AUTH_SERVICE_URL, logger));
  app.use('/api/billing', createServiceProxy('billing', env.BILLING_SERVICE_URL, logger));

  app.use(notFound);
  app.use(errorHandler);
  return app;
}
