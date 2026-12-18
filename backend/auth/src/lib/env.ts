import fs from 'node:fs';
import path from 'node:path';
import { config as loadDotenv } from 'dotenv';
import { z } from 'zod';

/**
 * Loads the nearest `.env`, searching up from the current folder. Each service
 * has its own `backend/<service>/.env` in development. In Docker there is no
 * file and the variables come from docker-compose instead.
 */
function loadDotenvFile(): void {
  let dir = process.cwd();
  for (let depth = 0; depth < 4; depth += 1) {
    const candidate = path.join(dir, '.env');
    if (fs.existsSync(candidate)) {
      loadDotenv({ path: candidate, quiet: true });
      return;
    }
    dir = path.dirname(dir);
  }
}

const DURATION_PATTERN = /^(\d+)([smhd])$/;
const SECONDS_PER_UNIT = { s: 1, m: 60, h: 60 * 60, d: 24 * 60 * 60 } as const;

/** "15m" -> 900. Only called on values that already match DURATION_PATTERN. */
function durationToSeconds(value: string): number {
  const amount = Number.parseInt(value, 10);
  const unit = value.slice(-1) as keyof typeof SECONDS_PER_UNIT;
  return amount * SECONDS_PER_UNIT[unit];
}

/** A signing secret: 32+ characters, and in production never the .env.example placeholder. */
export function secret(name: string) {
  return z
    .string()
    .min(32, `${name} must be at least 32 characters`)
    .refine(
      (value) => process.env.NODE_ENV !== 'production' || !value.startsWith('change-me'),
      `${name} still has the example value - set a real random secret in production`,
    );
}

/** Reusable env fields. Services pick what they need. */
export const envFields = {
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace']).default('info'),
  MONGO_URI: z.string().min(1, 'MONGO_URI is required'),
  REDIS_URL: z.string().url().default('redis://localhost:6379'),
  JWT_SECRET: secret('JWT_SECRET'),
  COOKIE_SECURE: z
    .enum(['true', 'false'])
    .default('false')
    .transform((value) => value === 'true'),
  SEED_DEMO: z
    .enum(['true', 'false'])
    .default('false')
    .transform((value) => value === 'true'),
  /** "true"/"false" flag, e.g. GATEWAY_MAINTENANCE=true */
  flag: () =>
    z
      .enum(['true', 'false'])
      .default('false')
      .transform((value) => value === 'true'),
  port: (fallback: number) => z.coerce.number().int().positive().default(fallback),
  /** A duration like "15m", "12h" or "7d" (units s/m/h/d), parsed to SECONDS. */
  duration: (fallback: string) =>
    z
      .string()
      .default(fallback)
      .refine((value) => DURATION_PATTERN.test(value), 'Use a duration like 30s, 15m, 12h or 7d')
      .transform(durationToSeconds),
};

/**
 * Validates `process.env` against the given shape and fails fast with a
 * readable message if anything is missing or wrong.
 */
export function loadEnv<T extends z.ZodRawShape>(shape: T): z.output<z.ZodObject<T>> {
  loadDotenvFile();
  const result = z.object(shape).safeParse(process.env);

  if (!result.success) {
    const problems = result.error.issues
      .map((issue) => `  - ${issue.path.map(String).join('.')}: ${issue.message}`)
      .join('\n');
    // eslint-disable-next-line no-console
    console.error(`\n❌ Invalid environment variables:\n${problems}\n`);
    process.exit(1);
  }

  return result.data;
}
