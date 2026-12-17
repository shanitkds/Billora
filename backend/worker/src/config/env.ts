import { envFields, loadEnv } from '../lib/env';
import { createLogger } from '../lib/logger';
import { z } from 'zod';

export const env = loadEnv({
  NODE_ENV: envFields.NODE_ENV,
  LOG_LEVEL: envFields.LOG_LEVEL,
  MONGO_URI: envFields.MONGO_URI,
  // Notifications are stored in the billing database (read by the billing service).
  BILLING_DB_NAME: z.string().default('billora_billing'),
  REDIS_URL: envFields.REDIS_URL,
  WORKER_CONCURRENCY: z.coerce.number().int().positive().default(5),
  /** How long shutdown may wait for running jobs before the process is forced to exit. */
  SHUTDOWN_TIMEOUT_MS: z.coerce.number().int().positive().default(10_000),
});

export const logger = createLogger('worker', env.LOG_LEVEL);
