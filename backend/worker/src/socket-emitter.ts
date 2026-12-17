import { userRoom } from './lib/constants';
import type { Logger } from './lib/logger';
import { createRedisClient } from './lib/redis';
import { Emitter } from '@socket.io/redis-emitter';

export interface UserEmitter {
  emitToUser(userId: string, event: string, payload: unknown): void;
}

/**
 * Emits Socket.IO events from outside the gateway: the event is published to
 * Redis, and the gateway (Redis adapter) delivers it to the user's room.
 * The worker never needs an HTTP connection to the gateway.
 */
export function createUserEmitter(redisUrl: string, logger: Logger) {
  const redis = createRedisClient(redisUrl, logger);
  const emitter = new Emitter(redis);

  const userEmitter: UserEmitter = {
    emitToUser: (userId, event, payload) => {
      emitter.to(userRoom(userId)).emit(event, payload);
    },
  };

  return { userEmitter, close: () => redis.disconnect() };
}
