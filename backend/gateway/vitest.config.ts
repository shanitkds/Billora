import { defineConfig } from 'vitest/config';

/**
 * Tests run with their own isolated env: these values win over any local
 * backend/gateway/.env (dotenv never overrides a variable that is already set).
 * The routing test points AUTH/BILLING_SERVICE_URL at local stub servers itself.
 */
export default defineConfig({
  test: {
    env: {
      NODE_ENV: 'test',
      LOG_LEVEL: 'fatal',
      REDIS_URL: 'redis://127.0.0.1:1',
      JWT_SECRET: 'test-access-secret-at-least-32-characters',
      CORS_ORIGIN: 'https://candidate3.kabanitech.com,http://localhost:3000',
      GATEWAY_MAINTENANCE: 'false',
    },
  },
});
