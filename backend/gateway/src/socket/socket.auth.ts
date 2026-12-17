import { AUTH_COOKIE_NAME } from '../lib/constants';
import { readCookie, verifyAccessToken } from '../lib/auth';
import type { Logger } from '../lib/logger';
import type { Server } from 'socket.io';

type SocketMiddleware = Parameters<Server['use']>[0];

/** Error message the browser receives in `connect_error` (it then refreshes the session once). */
export const SOCKET_UNAUTHORIZED = 'UNAUTHORIZED';

/**
 * Socket.IO handshake authentication.
 * HTTP requests are authenticated by the services themselves; the gateway's own
 * job is the real-time connection: no valid JWT → the socket is refused, so
 * nobody can listen to another user's notifications.
 * Token source: the httpOnly cookie (browser) or `auth.token` (other clients).
 */
export function createSocketAuth(jwtSecret: string, logger: Logger): SocketMiddleware {
  return (socket, next) => {
    const handshakeToken = (socket.handshake.auth as { token?: unknown } | undefined)?.token;
    const token =
      typeof handshakeToken === 'string'
        ? handshakeToken
        : readCookie(socket.handshake.headers.cookie, AUTH_COOKIE_NAME);
    const user = token ? verifyAccessToken(token, jwtSecret) : null;

    if (!user) {
      // Never log the token itself.
      logger.warn(
        { socketId: socket.id, reason: token ? 'invalid_token' : 'no_token' },
        'Socket connection refused',
      );
      next(new Error(SOCKET_UNAUTHORIZED));
      return;
    }

    socket.data.user = user;
    next();
  };
}
