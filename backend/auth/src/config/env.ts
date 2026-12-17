import { envFields, loadEnv } from '../lib/env';
import { createLogger } from '../lib/logger';
import { z } from 'zod';

export const env = loadEnv({
  NODE_ENV: envFields.NODE_ENV,
  LOG_LEVEL: envFields.LOG_LEVEL,
  MONGO_URI: envFields.MONGO_URI,
  AUTH_DB_NAME: z.string().default('billora_auth'),
  AUTH_PORT: envFields.port(4001),
  /** Signs ACCESS tokens. Must match gateway and billing (they verify them). */
  JWT_SECRET: envFields.JWT_SECRET,
  /** Access token lifetime, in seconds after parsing ("15m" -> 900). */
  JWT_ACCESS_EXPIRES_IN: envFields.duration('15m'),
  /** Signs REFRESH tokens. Auth-only and different from JWT_SECRET. */
  JWT_REFRESH_SECRET: z.string().min(32, 'JWT_REFRESH_SECRET must be at least 32 characters'),
  /** Refresh token lifetime, in seconds after parsing ("7d" -> 604800). */
  JWT_REFRESH_EXPIRES_IN: envFields.duration('7d'),
  COOKIE_SECURE: envFields.COOKIE_SECURE,
  /** Failed logins allowed per email before it is locked. */
  LOGIN_MAX_ATTEMPTS: z.coerce.number().int().positive().default(5),
  /** How long an email stays locked after too many failed logins. */
  LOGIN_LOCK_MINUTES: z.coerce.number().int().positive().default(15),
  SEED_DEMO: envFields.SEED_DEMO,
  DEMO_EMAIL: z.string().email().default('demo@billora.app'),
  DEMO_PASSWORD: z.string().min(8).default('Demo@12345'),
});

if (env.JWT_REFRESH_SECRET === env.JWT_SECRET) {
  // eslint-disable-next-line no-console
  console.error('\n❌ JWT_REFRESH_SECRET must be different from JWT_SECRET\n');
  process.exit(1);
}

export const logger = createLogger('auth', env.LOG_LEVEL);
