import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { pino } from 'pino';
import { SOCKET_EVENTS, userRoom } from '../lib/constants';
import type { InvoiceCreatedJob } from '../lib/types';
import { NotificationModel } from '../models/notification.model';
import { createNotificationService } from './notification.service';

const log = pino({ level: 'silent' });

const job: InvoiceCreatedJob = {
  invoiceId: 'inv-1',
  userId: 'user-1',
  invoiceNumber: 'INV-0001',
  customerName: 'Acme',
  total: 123_45,
};

/**
 * In-memory stand-in for the notifications collection: one document per
 * dedupeKey, like the unique index in MongoDB.
 */
function fakeCollection() {
  const docs = new Map<string, Record<string, unknown>>();

  const findOneAndUpdate = vi.fn(
    async (filter: { dedupeKey: string }, update: { $setOnInsert: Record<string, unknown> }) => {
      let doc = docs.get(filter.dedupeKey);
      if (!doc) {
        const createdAt = new Date('2026-01-01T00:00:00Z');
        doc = {
          id: `n-${docs.size + 1}`,
          ...update.$setOnInsert,
          get: (key: string) => (key === 'createdAt' ? createdAt : undefined),
          save: vi.fn(async () => undefined),
        };
        docs.set(filter.dedupeKey, doc);
      }
      return doc;
    },
  );

  return { docs, findOneAndUpdate };
}

describe('notification.service handleInvoiceCreated', () => {
  let collection: ReturnType<typeof fakeCollection>;
  const emitToUser = vi.fn();

  beforeEach(() => {
    collection = fakeCollection();
    vi.spyOn(NotificationModel, 'findOneAndUpdate').mockImplementation(
      collection.findOneAndUpdate as never,
    );
    emitToUser.mockReset();
  });

  afterEach(() => vi.restoreAllMocks());

  it('saves an unread notification with the invoice details', async () => {
    const service = createNotificationService({ emitter: { emitToUser } });
    await service.handleInvoiceCreated(job, log);

    const [filter, update] = collection.findOneAndUpdate.mock.calls[0]!;
    expect(filter).toEqual({ dedupeKey: 'invoice-created-inv-1' });
    expect(update.$setOnInsert).toMatchObject({
      userId: 'user-1',
      type: 'INVOICE_CREATED',
      title: 'Invoice created successfully',
      invoiceId: 'inv-1',
      read: false,
    });
    expect(update.$setOnInsert.message).toContain('INV-0001');
  });

  it('emits notification:new only to the job user', async () => {
    const service = createNotificationService({ emitter: { emitToUser } });
    const result = await service.handleInvoiceCreated(job, log);

    expect(result).toEqual({ notificationId: 'n-1', emitted: true });
    expect(emitToUser).toHaveBeenCalledOnce();
    expect(emitToUser).toHaveBeenCalledWith(
      'user-1',
      SOCKET_EVENTS.NOTIFICATION_NEW,
      expect.objectContaining({ id: 'n-1', read: false, invoiceId: 'inv-1' }),
    );
    expect(userRoom('user-1')).toBe('user:user-1');
  });

  it('is idempotent: the same job twice → one notification, one emit', async () => {
    const service = createNotificationService({ emitter: { emitToUser } });

    const first = await service.handleInvoiceCreated(job, log);
    const second = await service.handleInvoiceCreated(job, log);

    expect(collection.docs.size).toBe(1);
    expect(emitToUser).toHaveBeenCalledOnce();
    expect(first.emitted).toBe(true);
    expect(second).toEqual({ notificationId: first.notificationId, emitted: false });
  });

  it('reads the existing document when a concurrent insert hits the unique index', async () => {
    const existing = await collection.findOneAndUpdate(
      { dedupeKey: 'invoice-created-inv-1' },
      { $setOnInsert: { userId: 'user-1', read: false, deliveredAt: new Date() } },
    );
    vi.spyOn(NotificationModel, 'findOneAndUpdate').mockRejectedValueOnce(
      Object.assign(new Error('E11000 duplicate key'), { code: 11000 }),
    );
    vi.spyOn(NotificationModel, 'findOne').mockResolvedValueOnce(existing as never);

    const service = createNotificationService({ emitter: { emitToUser } });
    const result = await service.handleInvoiceCreated(job, log);

    expect(result).toEqual({ notificationId: 'n-1', emitted: false });
    expect(emitToUser).not.toHaveBeenCalled();
  });

  it('rethrows database errors so BullMQ retries the job', async () => {
    vi.spyOn(NotificationModel, 'findOneAndUpdate').mockRejectedValueOnce(
      new Error('MongoNetworkError'),
    );
    const service = createNotificationService({ emitter: { emitToUser } });

    await expect(service.handleInvoiceCreated(job, log)).rejects.toThrow('MongoNetworkError');
    expect(emitToUser).not.toHaveBeenCalled();
  });
});
