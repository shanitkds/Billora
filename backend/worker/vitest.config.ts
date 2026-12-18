import { defineConfig } from 'vitest/config';

/**
 * Tests run with their own isolated env: these values win over any local
 * backend/worker/.env (dotenv never overrides a variable that is already set).
 *
 * The BullMQ tests (*.redis.test.ts) need a real, THROW-AWAY Redis and run only when
 * REDIS_TEST_URL is set, e.g. REDIS_TEST_URL=redis://127.0.0.1:6390/15 (they wipe the
 * queue in that database). Without it they are reported as skipped, never as passed.
 */
export default defineConfig({
  test: {
    env: {
      NODE_ENV: 'test',
      LOG_LEVEL: 'fatal',
      MONGO_URI: 'mongodb://127.0.0.1:1/not-used-in-tests',
      BILLING_DB_NAME: 'billora_worker_test',
      REDIS_URL: process.env.REDIS_TEST_URL ?? 'redis://127.0.0.1:1',
      WORKER_CONCURRENCY: '2',
      SHUTDOWN_TIMEOUT_MS: '10000',
    },
    // The first run downloads a MongoDB binary for mongodb-memory-server.
    hookTimeout: 120_000,
    testTimeout: 30_000,
  },
});
