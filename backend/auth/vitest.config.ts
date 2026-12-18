import { defineConfig } from 'vitest/config';

/**
 * Tests run with their own isolated env: these values win over any local
 * backend/auth/.env (dotenv never overrides a variable that is already set),
 * so a test can never reach a real database or use a real secret.
 * MONGO_URI is a placeholder: integration tests connect to an in-memory MongoDB.
 */
export default defineConfig({
  test: {
    env: {
      NODE_ENV: 'test',
      LOG_LEVEL: 'fatal',
      MONGO_URI: 'mongodb://127.0.0.1:1/not-used-in-tests',
      AUTH_DB_NAME: 'billora_auth_test',
      JWT_SECRET: 'test-access-secret-at-least-32-characters',
      JWT_REFRESH_SECRET: 'test-refresh-secret-at-least-32-characters',
      JWT_ACCESS_EXPIRES_IN: '15m',
      JWT_REFRESH_EXPIRES_IN: '7d',
      COOKIE_SECURE: 'false',
      LOGIN_MAX_ATTEMPTS: '3',
      LOGIN_LOCK_MINUTES: '15',
      SEED_DEMO: 'false',
      DEMO_EMAIL: 'demo@billora.app',
      DEMO_PASSWORD: 'Demo@12345',
    },
    // The first run downloads a MongoDB binary for mongodb-memory-server.
    hookTimeout: 120_000,
  },
});
