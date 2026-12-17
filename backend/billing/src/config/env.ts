import { envFields, loadEnv } from '../lib/env';
import { createLogger } from '../lib/logger';
import { z } from 'zod';

export const env = loadEnv({
  NODE_ENV: envFields.NODE_ENV,
  LOG_LEVEL: envFields.LOG_LEVEL,
  MONGO_URI: envFields.MONGO_URI,
  BILLING_DB_NAME: z.string().default('billora_billing'),
  BILLING_PORT: envFields.port(4002),
  REDIS_URL: envFields.REDIS_URL,
  JWT_SECRET: envFields.JWT_SECRET,
  SEED_DEMO: envFields.SEED_DEMO,
  /** true → billing API answers 503 (e.g. during a data migration). */
  BILLING_MAINTENANCE: envFields.flag(),
});

export const logger = createLogger('billing', env.LOG_LEVEL);
