import { AUTH_COOKIE_NAME } from '../lib/constants';
import { readCookie, verifyAccessToken } from '../lib/auth';
import type { Server } from 'socket.io';
import { env } from '../config';

type SocketMiddleware = Parameters<Server['use']>[0];

/**
 * Socket.IO handshake authentication.
 * HTTP requests are authenticated by the services themselves; the gateway's own
 * job is the real-time connection: no valid JWT → the socket is refused, so
 * nobody can listen to another user's notifications.
 * Token source: the httpOnly cookie (browser) or `auth.token` (other clients).
 */
export const authenticateSocket: SocketMiddleware = (socket, next) => {
  const handshakeToken = (socket.handshake.auth as { token?: unknown }).token;
  const token =
    typeof handshakeToken === 'string'
      ? handshakeToken
      : readCookie(socket.handshake.headers.cookie, AUTH_COOKIE_NAME);
  const user = token ? verifyAccessToken(token, env.JWT_SECRET) : null;

  if (!user) {
    next(new Error('UNAUTHORIZED'));
    return;
  }
  socket.data.user = user;
  next();
};
