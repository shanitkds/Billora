import { sendOk } from './utils/ApiResponse';
import { createHttpLogger } from './lib/logger';
import { mongoStatus } from './lib/mongo';
import { queueStatus } from './queue/notification.producer';
import cookieParser from 'cookie-parser';
import express from 'express';
import { logger } from './config';
import { errorHandler } from './middlewares/errorHandler';
import { maintenance } from './middlewares/maintenance';
import { notFound } from './middlewares/notFound';
import { requestId } from './middlewares/requestId';
import billingRoutes from './routes/billing.routes';

/** The billing service's middleware chain, top to bottom. */
export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 'loopback, uniquelocal'); // real client IP from the gateway (private network only)

  app.use(requestId);
  app.use(createHttpLogger(logger));

  // Liveness (always 200) plus dependency status; billing keeps serving reads while Redis is down.
  app.get('/health', (_req, res) =>
    sendOk(res, { status: 'ok', service: 'billing', mongo: mongoStatus(), redis: queueStatus() }),
  );
  app.use(maintenance); // after /health so health checks still pass

  app.use(express.json({ limit: '100kb' }));
  app.use(cookieParser());

  app.use(billingRoutes); // authenticate → csrf → [writeLimiter] → validate → controller

  app.use(notFound);
  app.use(errorHandler);
  return app;
}
