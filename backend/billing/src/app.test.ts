/**
 * Billing API integration tests: the real Express app + a throw-away in-memory MongoDB.
 * The BullMQ producer is replaced by a spy (no Redis here); the real queue is
 * covered by the worker's Redis tests. Env comes from vitest.config.ts.
 */
import { MongoMemoryServer } from 'mongodb-memory-server';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

const { enqueueInvoiceCreated } = vi.hoisted(() => ({
  enqueueInvoiceCreated: vi.fn(async (_job: unknown) => true),
}));
vi.mock('./queue/notification.producer', () => ({
  enqueueInvoiceCreated,
  queueStatus: () => 'up',
  closeQueue: async () => undefined,
}));

const { createApp } = await import('./app');
const { env, logger } = await import('./config');
const { signAccessToken } = await import('./lib/auth');
const { AUTH_COOKIE_NAME, CSRF_COOKIE_NAME, CSRF_HEADER_NAME } = await import('./lib/constants');
const { createCsrfToken } = await import('./lib/middlewares/csrf');
const { connectMongo, disconnectMongo } = await import('./lib/mongo');

const app = createApp();
const alice = { id: '665f1c2b9d3e4a00000000a1', email: 'alice@example.com', name: 'Alice' };
const bob = { id: '665f1c2b9d3e4a00000000b2', email: 'bob@example.com', name: 'Bob' };
const bearer = (user: typeof alice) => `Bearer ${signAccessToken(user, env.JWT_SECRET, '1h')}`;

let mongo: MongoMemoryServer;
let customerId: string;

beforeAll(async () => {
  // Generous launch timeout: a cold mongod start on CI/Windows can exceed the 10 s default.
  mongo = await MongoMemoryServer.create({ instance: { launchTimeout: 60_000 } });
  await connectMongo(mongo.getUri(), env.BILLING_DB_NAME, logger);

  const res = await request(app)
    .post('/customers')
    .set('Authorization', bearer(alice))
    .send({ name: 'Acme Traders', email: 'billing@acme.test' });
  expect(res.status).toBe(201);
  customerId = res.body.data.id;
});

afterAll(async () => {
  await disconnectMongo();
  await mongo?.stop();
});

beforeEach(() => enqueueInvoiceCreated.mockClear());

/** Creates an invoice for Alice and returns the response. */
function createInvoice(body: Record<string, unknown>) {
  return request(app).post('/invoices').set('Authorization', bearer(alice)).send(body);
}

describe('GET /health', () => {
  it('reports MongoDB and Redis status without secrets', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body.data).toEqual({ status: 'ok', service: 'billing', mongo: 'up', redis: 'up' });
  });
});

describe('authentication and CSRF', () => {
  it('rejects requests without a token (401)', async () => {
    const res = await request(app).get('/invoices');
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });

  it('rejects a token signed with another secret (401)', async () => {
    const forged = signAccessToken(alice, 'another-secret-that-is-also-32-chars-long', '1h');
    const res = await request(app).get('/invoices').set('Authorization', `Bearer ${forged}`);
    expect(res.status).toBe(401);
  });

  it('refuses a cookie-authenticated write without the CSRF header (403)', async () => {
    const token = signAccessToken(alice, env.JWT_SECRET, '1h');
    const res = await request(app)
      .post('/customers')
      .set('Cookie', `${AUTH_COOKIE_NAME}=${token}`)
      .send({ name: 'No Csrf', email: 'nocsrf@acme.test' });
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('CSRF_INVALID');
  });

  it('refuses another user’s CSRF token (403) and accepts the user’s own (201)', async () => {
    const token = signAccessToken(alice, env.JWT_SECRET, '1h');
    const send = (csrf: string) =>
      request(app)
        .post('/customers')
        .set('Cookie', `${AUTH_COOKIE_NAME}=${token}; ${CSRF_COOKIE_NAME}=${csrf}`)
        .set(CSRF_HEADER_NAME, csrf)
        .send({ name: 'With Csrf', email: `csrf-${csrf.length}@acme.test` });

    expect((await send(createCsrfToken(bob.id, env.JWT_SECRET))).status).toBe(403);
    expect((await send(createCsrfToken(alice.id, env.JWT_SECRET))).status).toBe(201);
  });
});

describe('POST /invoices', () => {
  it('computes totals on the server in integer paise and ignores client totals', async () => {
    const res = await createInvoice({
      customerId,
      items: [
        { description: 'Pins', quantity: 3, unitPrice: '0.10' },
        { description: 'Consulting', quantity: 1, unitPrice: '125.50' },
      ],
      subtotal: 1,
      total: 999_999,
    });

    expect(res.status).toBe(201);
    const invoice = res.body.data;
    expect(invoice.items.map((item: { lineTotal: number }) => item.lineTotal)).toEqual([30, 12550]);
    expect(invoice.subtotal).toBe(12580);
    expect(invoice.total).toBe(12580);
    expect(invoice.status).toBe('UNPAID');
    expect(invoice.number).toMatch(/^INV-\d{4}$/);
    expect(invoice.notificationQueued).toBe(true);
  });

  it('hands the notification job to the queue with ids and paise only', async () => {
    const res = await createInvoice({
      customerId,
      items: [{ description: 'Widget', quantity: 2, unitPrice: '10' }],
    });

    expect(enqueueInvoiceCreated).toHaveBeenCalledTimes(1);
    expect(enqueueInvoiceCreated).toHaveBeenCalledWith({
      invoiceId: res.body.data.id,
      userId: alice.id,
      invoiceNumber: res.body.data.number,
      customerName: 'Acme Traders',
      total: 2000,
    });
  });

  it('still creates the invoice when the queue is unavailable (notificationQueued: false)', async () => {
    enqueueInvoiceCreated.mockResolvedValueOnce(false);
    const res = await createInvoice({
      customerId,
      items: [{ description: 'Offline', quantity: 1, unitPrice: '1' }],
    });
    expect(res.status).toBe(201);
    expect(res.body.data.notificationQueued).toBe(false);
  });

  it('numbers invoices without gaps per user', async () => {
    const first = await createInvoice({
      customerId,
      items: [{ description: 'A', quantity: 1, unitPrice: '1' }],
    });
    const second = await createInvoice({
      customerId,
      items: [{ description: 'B', quantity: 1, unitPrice: '1' }],
    });
    const n = (res: request.Response) => Number(String(res.body.data.number).slice(4));
    expect(n(second)).toBe(n(first) + 1);
  });

  it.each([
    ['no line items', { items: [] }, 'items'],
    [
      'more than 2 decimals',
      { items: [{ description: 'X', quantity: 1, unitPrice: '1.234' }] },
      'items.0.unitPrice',
    ],
    [
      'a fractional quantity',
      { items: [{ description: 'X', quantity: 1.5, unitPrice: '1' }] },
      'items.0.quantity',
    ],
    [
      'a missing description',
      { items: [{ description: ' ', quantity: 1, unitPrice: '1' }] },
      'items.0.description',
    ],
  ])('rejects %s with 400 and field details', async (_label, body, field) => {
    const res = await createInvoice({ customerId, ...body });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.details).toHaveProperty([field]);
    expect(enqueueInvoiceCreated).not.toHaveBeenCalled();
  });

  it('refuses a customer that belongs to another user (404)', async () => {
    const res = await request(app)
      .post('/invoices')
      .set('Authorization', bearer(bob))
      .send({ customerId, items: [{ description: 'X', quantity: 1, unitPrice: '1' }] });
    expect(res.status).toBe(404);
  });
});

describe('reading invoices', () => {
  it('lists the user’s invoices with server-side pagination meta', async () => {
    const res = await request(app)
      .get('/invoices')
      .query({ page: 1, limit: 2 })
      .set('Authorization', bearer(alice));
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(2);
    expect(res.body.meta).toMatchObject({ page: 1, limit: 2 });
    expect(res.body.meta.total).toBeGreaterThanOrEqual(5);
  });

  it('returns one invoice to its owner and 404 to anyone else', async () => {
    const created = await createInvoice({
      customerId,
      items: [{ description: 'Own', quantity: 1, unitPrice: '5' }],
    });
    const id = created.body.data.id;

    const own = await request(app).get(`/invoices/${id}`).set('Authorization', bearer(alice));
    const other = await request(app).get(`/invoices/${id}`).set('Authorization', bearer(bob));
    expect(own.status).toBe(200);
    expect(own.body.data.id).toBe(id);
    expect(other.status).toBe(404);

    const bobsList = await request(app).get('/invoices').set('Authorization', bearer(bob));
    expect(bobsList.body.data).toEqual([]);
  });

  it('rejects a malformed id with 400', async () => {
    const res = await request(app).get('/invoices/not-an-id').set('Authorization', bearer(alice));
    expect(res.status).toBe(400);
  });
});

describe('paid invoices are locked', () => {
  it('mark paid → PUT answers 409 INVOICE_LOCKED → mark unpaid unlocks editing', async () => {
    const created = await createInvoice({
      customerId,
      items: [{ description: 'Lock', quantity: 1, unitPrice: '5' }],
    });
    const id = created.body.data.id;
    const edit = { customerId, items: [{ description: 'Edited', quantity: 2, unitPrice: '5' }] };

    const paid = await request(app)
      .patch(`/invoices/${id}/pay`)
      .set('Authorization', bearer(alice));
    expect(paid.status).toBe(200);
    expect(paid.body.data.status).toBe('PAID');

    const locked = await request(app)
      .put(`/invoices/${id}`)
      .set('Authorization', bearer(alice))
      .send(edit);
    expect(locked.status).toBe(409);
    expect(locked.body.error.code).toBe('INVOICE_LOCKED');

    await request(app)
      .patch(`/invoices/${id}/status`)
      .set('Authorization', bearer(alice))
      .send({ status: 'UNPAID' })
      .expect(200);
    const edited = await request(app)
      .put(`/invoices/${id}`)
      .set('Authorization', bearer(alice))
      .send(edit);
    expect(edited.status).toBe(200);
    expect(edited.body.data.total).toBe(1000);
  });
});
