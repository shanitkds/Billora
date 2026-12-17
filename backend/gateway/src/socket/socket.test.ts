import { afterEach, describe, expect, it } from 'vitest';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { pino } from 'pino';
import { Server } from 'socket.io';
import { io as connectClient, type Socket as ClientSocket } from 'socket.io-client';
import { signAccessToken } from '../lib/auth';
import { AUTH_COOKIE_NAME, SOCKET_EVENTS, userRoom } from '../lib/constants';
import { createSocketAuth, SOCKET_UNAUTHORIZED } from './socket.auth';
import { registerSocketRooms } from './socket.rooms';

const SECRET = 'test-secret-at-least-32-characters-long';
const logger = pino({ level: 'silent' });

const alice = { id: 'user-a', email: 'a@example.com', name: 'Alice' };
const bob = { id: 'user-b', email: 'b@example.com', name: 'Bob' };

/** A real Socket.IO server with the gateway's auth + rooms (in-memory adapter, no Redis). */
async function startServer() {
  const httpServer = createServer();
  const io = new Server(httpServer);
  io.use(createSocketAuth(SECRET, logger));
  registerSocketRooms(io, logger);
  await new Promise<void>((resolve) => httpServer.listen(0, resolve));
  const url = `http://localhost:${(httpServer.address() as AddressInfo).port}`;
  return { io, url };
}

const clients: ClientSocket[] = [];
let server: Awaited<ReturnType<typeof startServer>> | undefined;

afterEach(async () => {
  clients.splice(0).forEach((client) => client.disconnect());
  await server?.io.close();
  server = undefined;
});

/** Resolves on connect, rejects with the server's connect_error message. */
function connect(url: string, options: Parameters<typeof connectClient>[1] = {}) {
  const client = connectClient(url, { reconnection: false, transports: ['websocket'], ...options });
  clients.push(client);
  return new Promise<ClientSocket>((resolve, reject) => {
    client.once('connect', () => resolve(client));
    client.once('connect_error', (err) => reject(err));
  });
}

const tokenFor = (user: typeof alice) => signAccessToken(user, SECRET, '5m');

describe('socket.auth (handshake)', () => {
  it('refuses a connection without a token', async () => {
    server = await startServer();
    await expect(connect(server.url)).rejects.toThrow(SOCKET_UNAUTHORIZED);
  });

  it('refuses a token signed with another secret', async () => {
    server = await startServer();
    const forged = signAccessToken(alice, 'another-secret-that-is-also-long-enough', '5m');
    await expect(connect(server.url, { auth: { token: forged } })).rejects.toThrow(
      SOCKET_UNAUTHORIZED,
    );
  });

  it('refuses an expired token', async () => {
    server = await startServer();
    const expired = signAccessToken(alice, SECRET, '-1s');
    await expect(connect(server.url, { auth: { token: expired } })).rejects.toThrow(
      SOCKET_UNAUTHORIZED,
    );
  });

  it('accepts a valid token from auth.token or from the auth cookie', async () => {
    server = await startServer();
    await expect(connect(server.url, { auth: { token: tokenFor(alice) } })).resolves.toBeTruthy();
    await expect(
      connect(server.url, {
        extraHeaders: { cookie: `${AUTH_COOKIE_NAME}=${tokenFor(alice)}` },
      }),
    ).resolves.toBeTruthy();
  });
});

describe('socket.rooms (user isolation)', () => {
  it('delivers an event for user A only to user A', async () => {
    server = await startServer();
    const clientA = await connect(server.url, { auth: { token: tokenFor(alice) } });
    const clientB = await connect(server.url, { auth: { token: tokenFor(bob) } });

    const receivedByB: unknown[] = [];
    clientB.on(SOCKET_EVENTS.NOTIFICATION_NEW, (payload) => receivedByB.push(payload));
    const receivedByA = new Promise((resolve) =>
      clientA.once(SOCKET_EVENTS.NOTIFICATION_NEW, resolve),
    );

    // Same call the worker makes through redis-emitter.
    server.io.to(userRoom(alice.id)).emit(SOCKET_EVENTS.NOTIFICATION_NEW, { id: 'n-1' });

    await expect(receivedByA).resolves.toEqual({ id: 'n-1' });
    await new Promise((resolve) => setTimeout(resolve, 100)); // give B time to (wrongly) receive it
    expect(receivedByB).toEqual([]);
  });

  it('puts each socket only in its own user room', async () => {
    server = await startServer();
    await connect(server.url, { auth: { token: tokenFor(alice) } });

    const [socket] = await server.io.fetchSockets();
    expect([...socket!.rooms].filter((room) => room.startsWith('user:'))).toEqual([
      userRoom(alice.id),
    ]);
  });
});
