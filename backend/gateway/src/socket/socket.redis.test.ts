/**
 * The production notification path with a REAL Redis (REDIS_TEST_URL, see vitest.config.ts):
 * worker-style redis-emitter → Redis → gateway Socket.IO server (Redis adapter, JWT auth,
 * user rooms) → browser client. Skipped (not passed) when REDIS_TEST_URL is not set.
 */
import { Emitter } from '@socket.io/redis-emitter';
import { Redis } from 'ioredis';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { pino } from 'pino';
import { io as connectClient, type Socket as ClientSocket } from 'socket.io-client';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { signAccessToken } from '../lib/auth';
import { SOCKET_EVENTS, userRoom } from '../lib/constants';
import { attachSocketServer } from './socket.server';

const REDIS_TEST_URL = process.env.REDIS_TEST_URL;
const SECRET = 'test-access-secret-at-least-32-characters';
const logger = pino({ level: 'silent' });
const alice = { id: 'user-a', email: 'a@example.com', name: 'Alice' };
const bob = { id: 'user-b', email: 'b@example.com', name: 'Bob' };

describe.skipIf(!REDIS_TEST_URL)('Socket.IO through the Redis adapter', () => {
  let sockets: ReturnType<typeof attachSocketServer>;
  let url: string;
  let emitterRedis: Redis;
  let emitter: Emitter;
  const clients: ClientSocket[] = [];

  beforeAll(async () => {
    const httpServer = createServer();
    sockets = attachSocketServer(httpServer, {
      corsOrigins: ['http://localhost:3000'],
      redisUrl: REDIS_TEST_URL!,
      jwtSecret: SECRET,
      logger,
    });
    await new Promise<void>((resolve) => httpServer.listen(0, resolve));
    url = `http://localhost:${(httpServer.address() as AddressInfo).port}`;

    emitterRedis = new Redis(REDIS_TEST_URL!);
    emitter = new Emitter(emitterRedis);
  });

  afterAll(async () => {
    clients.forEach((client) => client.disconnect());
    await sockets?.close();
    await emitterRedis?.quit();
  });

  function connect(user: typeof alice, options: Parameters<typeof connectClient>[1] = {}) {
    const client = connectClient(url, {
      auth: { token: signAccessToken(user, SECRET, '5m') },
      transports: ['websocket'],
      reconnectionDelay: 50,
      ...options,
    });
    clients.push(client);
    return new Promise<ClientSocket>((resolve, reject) => {
      client.once('connect', () => resolve(client));
      client.once('connect_error', reject);
    });
  }

  /** The adapter subscribes asynchronously; emit until the first delivery lands. */
  async function emitUntilReceived(client: ClientSocket, userId: string, payload: object) {
    const received = new Promise((resolve) => client.once(SOCKET_EVENTS.NOTIFICATION_NEW, resolve));
    let done = false;
    void received.then(() => (done = true));
    for (let i = 0; i < 50 && !done; i += 1) {
      emitter.to(userRoom(userId)).emit(SOCKET_EVENTS.NOTIFICATION_NEW, payload);
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
    return received;
  }

  it('refuses an unauthenticated connection', async () => {
    await expect(connect(alice, { auth: {} })).rejects.toThrow('UNAUTHORIZED');
  });

  it('delivers an emitted notification only to its user, never to another user', async () => {
    const clientA = await connect(alice);
    const clientB = await connect(bob);
    const receivedByB: unknown[] = [];
    clientB.on(SOCKET_EVENTS.NOTIFICATION_NEW, (payload) => receivedByB.push(payload));

    await expect(emitUntilReceived(clientA, alice.id, { id: 'n-1' })).resolves.toEqual({
      id: 'n-1',
    });
    await new Promise((resolve) => setTimeout(resolve, 200));
    expect(receivedByB).toEqual([]);
  });

  it('reconnects after a dropped connection and keeps receiving its notifications', async () => {
    const client = await connect(alice);
    const dropped = new Promise((resolve) => client.once('disconnect', resolve));

    // Simulate a network drop: the server-side transport dies (not a deliberate disconnect).
    sockets.io.sockets.sockets.get(client.id!)!.conn.close();
    await expect(dropped).resolves.toBe('transport close'); // a reason socket.io retries
    await new Promise((resolve) => client.once('connect', () => resolve(undefined))); // back, with a new handshake
    expect(client.connected).toBe(true);

    await expect(emitUntilReceived(client, alice.id, { id: 'n-2' })).resolves.toEqual({
      id: 'n-2',
    });
  });
});
