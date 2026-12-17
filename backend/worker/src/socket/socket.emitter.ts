import { userRoom } from '../lib/constants';
import type { Logger } from '../lib/logger';
import { closeRedis, createRedisClient } from '../lib/redis';
import { Emitter } from '@socket.io/redis-emitter';

export interface UserEmitter {
  emitToUser(userId: string, event: string, payload: unknown): void;
}

/**
 * Emits Socket.IO events from outside the gateway: the event is published to
 * Redis, and the gateway (Redis adapter) delivers it to the user's room
 * `user:<id>`. Only that user's sockets receive it. The worker never needs an
 * HTTP connection to the gateway.
 */
export function createUserEmitter(redisUrl: string, logger: Logger) {
  const redis = createRedisClient(redisUrl, logger, undefined, 'Redis (emitter)');
  const emitter = new Emitter(redis);

  const userEmitter: UserEmitter = {
    emitToUser: (userId, event, payload) => {
      emitter.to(userRoom(userId)).emit(event, payload);
    },
  };

  /** `quit()` flushes a publish that is still pending, so no notification is lost on shutdown. */
  return { userEmitter, close: () => closeRedis(redis) };
}
