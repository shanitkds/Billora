import { sendOk } from './utils/ApiResponse';
import { createHttpLogger } from './lib/logger';
import { mongoStatus } from './lib/mongo';
import cookieParser from 'cookie-parser';
import express from 'express';
import { logger } from './config';
import { errorHandler } from './middlewares/errorHandler';
import { notFound } from './middlewares/notFound';
import { requestId } from './middlewares/requestId';
import authRoutes from './routes/auth.routes';

/** The auth service's middleware chain, top to bottom. */
export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 'loopback, uniquelocal'); // real client IP from the gateway (private network only)

  app.use(requestId);
  app.use(createHttpLogger(logger));

  app.get('/health', (_req, res) =>
    sendOk(res, { status: 'ok', service: 'auth', mongo: mongoStatus() }),
  );

  app.use(express.json({ limit: '10kb' }));
  app.use(cookieParser());

  app.use(authRoutes);

  app.use(notFound);
  app.use(errorHandler);
  return app;
}
