import { defineConfig } from 'vitest/config';

/**
 * Tests run with their own isolated env: these values win over any local
 * backend/billing/.env (dotenv never overrides a variable that is already set),
 * so a test can never reach a real database, Redis or secret.
 * MONGO_URI is a placeholder: integration tests connect to an in-memory MongoDB.
 * REDIS_URL points at a closed port; app.test.ts replaces the queue producer.
 */
export default defineConfig({
  test: {
    env: {
      NODE_ENV: 'test',
      LOG_LEVEL: 'fatal',
      MONGO_URI: 'mongodb://127.0.0.1:1/not-used-in-tests',
      BILLING_DB_NAME: 'billora_billing_test',
      REDIS_URL: 'redis://127.0.0.1:1',
      JWT_SECRET: 'test-access-secret-at-least-32-characters',
      SEED_DEMO: 'false',
      BILLING_MAINTENANCE: 'false',
    },
    // The first run downloads a MongoDB binary for mongodb-memory-server.
    hookTimeout: 120_000,
  },
});
