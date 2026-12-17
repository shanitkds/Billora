import type { Logger } from '../lib/logger';
import { createRedisClient, logRedisStatus } from '../lib/redis';
import { createAdapter } from '@socket.io/redis-adapter';
import type { Server as HttpServer } from 'node:http';
import { Server } from 'socket.io';
import { createSocketAuth } from './socket.auth';
import { registerSocketRooms } from './socket.rooms';

interface SocketServerOptions {
  corsOrigins: string[];
  redisUrl: string;
  jwtSecret: string;
  logger: Logger;
}

/**
 * Real-time notifications.
 *  1. `socket.auth`  refuses connections without a valid JWT.
 *  2. `socket.rooms` puts the socket in its private room `user:<id>`.
 *  3. The worker publishes events to that room through Redis (redis-emitter);
 *     the Redis adapter delivers them here → only the intended user receives them.
 */
export function attachSocketServer(httpServer: HttpServer, options: SocketServerOptions) {
  const { corsOrigins, redisUrl, jwtSecret, logger } = options;

  // Pub/sub clients must wait for Redis, not give up: the adapter's subscribe
  // call is not awaited, so a "max retries" rejection would crash the gateway
  // while Redis is down. `duplicate()` copies this option to the sub client.
  const pubClient = createRedisClient(redisUrl, logger, { maxRetriesPerRequest: null });
  const subClient = pubClient.duplicate();
  logRedisStatus(subClient, logger, 'Redis (sub)');

  const io = new Server(httpServer, {
    cors: { origin: corsOrigins, credentials: true },
  });
  io.adapter(createAdapter(pubClient, subClient));
  io.use(createSocketAuth(jwtSecret, logger));
  registerSocketRooms(io, logger);

  return {
    io,
    /** Disconnects every socket, closes the HTTP server, then the Redis clients. */
    close: async () => {
      await io.close();
      pubClient.disconnect();
      subClient.disconnect();
    },
  };
}
