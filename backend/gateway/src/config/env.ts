import { envFields, loadEnv } from '../lib/env';
import { createLogger } from '../lib/logger';
import { z } from 'zod';

export const env = loadEnv({
  NODE_ENV: envFields.NODE_ENV,
  LOG_LEVEL: envFields.LOG_LEVEL,
  GATEWAY_PORT: envFields.port(4000),
  AUTH_SERVICE_URL: z.string().url().default('http://localhost:4001'),
  BILLING_SERVICE_URL: z.string().url().default('http://localhost:4002'),
  REDIS_URL: envFields.REDIS_URL,
  JWT_SECRET: envFields.JWT_SECRET,
  /** true → the whole API answers 503 (planned maintenance). */
  GATEWAY_MAINTENANCE: envFields.flag(),
  /** Comma-separated list of allowed browser origins. */
  CORS_ORIGIN: z
    .string()
    .default('http://localhost:3000')
    .transform((value) => value.split(',').map((origin) => origin.trim())),
});

export const logger = createLogger('gateway', env.LOG_LEVEL);
