import { createRedisClient } from '../lib/redis';
import { env, logger } from './env';

/** Producer connection fails fast: if Redis is down, the API must not hang. */
export function createQueueConnection() {
  return createRedisClient(env.REDIS_URL, logger, {
    enableOfflineQueue: false,
    maxRetriesPerRequest: 1,
  });
}
