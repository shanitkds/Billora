import { Redis, type RedisOptions } from 'ioredis';
import { errorText, type Logger } from './logger';

/**
 * Creates an ioredis client with logging.
 * BullMQ workers need `maxRetriesPerRequest: null` (blocking commands);
 * producers should fail fast instead – pass options accordingly.
 */
export function createRedisClient(
  url: string,
  logger: Logger,
  options: RedisOptions = {},
  label = 'Redis',
): Redis {
  const client = new Redis(url, options);
  logRedisStatus(client, logger, label);
  return client;
}

/**
 * ioredis retries a lost connection about once a second and emits an error
 * each time. Log the outage once, then log again when Redis is back.
 */
export function logRedisStatus(client: Redis, logger: Logger, label = 'Redis'): void {
  let down = false;

  client.on('error', (err) => {
    if (down) return;
    down = true;
    logger.warn({ err: errorText(err) }, `${label} unavailable - retrying in the background`);
  });

  client.on('ready', () => {
    logger.info(down ? `${label} reconnected` : `${label} connected`);
    down = false;
  });
}

/**
 * Closes a client cleanly. `quit()` waits for pending commands (e.g. an emitted
 * notification still being published); when Redis is down there is nothing to
 * flush, and `quit()` would wait for a reconnect, so disconnect at once.
 */
export async function closeRedis(client: Redis): Promise<void> {
  if (client.status === 'ready') {
    await client.quit();
  } else {
    client.disconnect();
  }
}
