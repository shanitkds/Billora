import { createRedisClient } from '../lib/redis';
import { env, logger } from './env';

/** BullMQ workers use blocking Redis commands → maxRetriesPerRequest must be null. */
export function createQueueConnection() {
  return createRedisClient(env.REDIS_URL, logger, { maxRetriesPerRequest: null }, 'Redis (queue)');
}
