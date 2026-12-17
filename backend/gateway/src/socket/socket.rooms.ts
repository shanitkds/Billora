import { userRoom } from '../lib/constants';
import type { Logger } from '../lib/logger';
import type { AuthUser } from '../lib/types';
import type { Server } from 'socket.io';

/**
 * Every authenticated socket joins exactly one private room: `user:<its own id>`.
 * The room comes from the verified JWT. There is no client "join" event, so a
 * browser can never subscribe to another user's notifications.
 * The worker emits `notification:new` to this room (redis-emitter → Redis adapter).
 */
export function registerSocketRooms(io: Server, logger: Logger): void {
  io.on('connection', (socket) => {
    const user = socket.data.user as AuthUser;
    void socket.join(userRoom(user.id));
    logger.info({ userId: user.id, socketId: socket.id }, 'Socket connected');

    socket.on('disconnect', (reason) => {
      logger.info({ userId: user.id, socketId: socket.id, reason }, 'Socket disconnected');
    });
  });
}
