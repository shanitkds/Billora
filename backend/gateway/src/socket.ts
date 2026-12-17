import { userRoom } from './lib/constants';
import type { AuthUser } from './lib/types';
import type { Logger } from './lib/logger';
import { createRedisClient, logRedisStatus } from './lib/redis';
import { createAdapter } from '@socket.io/redis-adapter';
import type { Server as HttpServer } from 'node:http';
import { Server } from 'socket.io';
import { authenticateSocket } from './middlewares/authenticate';

interface SocketServerOptions {
  corsOrigins: string[];
  redisUrl: string;
  logger: Logger;
}

/**
 * Real-time notifications.
 *  1. `authenticateSocket` refuses connections without a valid JWT.
 *  2. The socket joins its private room `user:<id>`.
 *  3. The worker publishes events to that room through Redis (redis-emitter);
 *     the Redis adapter delivers them here → only the intended user receives them.
 */
export function attachSocketServer(httpServer: HttpServer, options: SocketServerOptions) {
  const { corsOrigins, redisUrl, logger } = options;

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
  io.use(authenticateSocket);

  io.on('connection', (socket) => {
    const user = socket.data.user as AuthUser;
    void socket.join(userRoom(user.id));
    logger.info({ userId: user.id, socketId: socket.id }, 'Socket connected');

    socket.on('disconnect', (reason) => {
      logger.info({ userId: user.id, socketId: socket.id, reason }, 'Socket disconnected');
    });
  });

  return {
    io,
    close: async () => {
      await io.close();
      pubClient.disconnect();
      subClient.disconnect();
    },
  };
}
