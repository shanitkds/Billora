/**
 * BullMQ against a REAL Redis (REDIS_TEST_URL, see vitest.config.ts) + in-memory MongoDB.
 * Covers what the unit tests can't: actual retries with backoff, UnrecoverableError,
 * the failed set, duplicate job ids, idempotent notifications and graceful close.
 */
import { Queue, QueueEvents, type Job, type JobsOptions } from 'bullmq';
import { Redis } from 'ioredis';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { JOB_INVOICE_CREATED, NOTIFICATION_QUEUE, SOCKET_EVENTS, userRoom } from '../lib/constants';
import type { InvoiceCreatedJob } from '../lib/types';

const REDIS_TEST_URL = process.env.REDIS_TEST_URL;

describe.skipIf(!REDIS_TEST_URL)('notification worker with real Redis', async () => {
  // Imported lazily: config validates env and opens Redis connections on import.
  const { env, logger } = await import('../config');
  const { connectMongo, disconnectMongo } = await import('../lib/mongo');
  const { NotificationModel } = await import('../models/notification.model');
  const { createNotificationProcessor } = await import('../processors/notification.processor');
  const { createNotificationService } = await import('../services/notification.service');
  const { createNotificationWorker } = await import('./notification.worker');

  /** BullMQ needs maxRetriesPerRequest: null; QueueEvents gets its own (blocking) connection. */
  const redis = () => new Redis(env.REDIS_URL, { maxRetriesPerRequest: null });
  /** Same options as billing's producer, with a short backoff so the test is fast. */
  const jobOptions: JobsOptions = {
    attempts: 5,
    backoff: { type: 'exponential', delay: 50 },
    removeOnComplete: 1000,
    removeOnFail: false,
  };

  let mongo: MongoMemoryServer;
  let queue: Queue;
  let events: QueueEvents;
  let running: ReturnType<typeof createNotificationWorker> | undefined;

  const emitter = { emitToUser: vi.fn() };
  const realProcessor = () =>
    createNotificationProcessor({ service: createNotificationService({ emitter }), logger });

  const job = (invoiceId: string): InvoiceCreatedJob => ({
    invoiceId,
    userId: 'user-42',
    invoiceNumber: 'INV-0042',
    customerName: 'Acme',
    total: 123_45,
  });

  beforeAll(async () => {
    mongo = await MongoMemoryServer.create({ instance: { launchTimeout: 60_000 } });
    await connectMongo(mongo.getUri(), env.BILLING_DB_NAME, logger);
    queue = new Queue(NOTIFICATION_QUEUE, { connection: redis(), defaultJobOptions: jobOptions });
    events = new QueueEvents(NOTIFICATION_QUEUE, { connection: redis() });
    await events.waitUntilReady();
  });

  beforeEach(async () => {
    await queue.obliterate({ force: true });
    await NotificationModel.deleteMany({});
    emitter.emitToUser.mockClear();
  });

  afterEach(async () => {
    await running?.close();
    running = undefined;
  });

  afterAll(async () => {
    await events?.close();
    await queue?.close();
    await disconnectMongo();
    await mongo?.stop();
  });

  /** Resolves with the job's final state, without throwing on failure. */
  async function settle(added: Job): Promise<string> {
    try {
      await added.waitUntilFinished(events, 20_000);
    } catch {
      // failed: the state below says so
    }
    return (await queue.getJobState(added.id!)) as string;
  }

  it('connects to Redis and processes a job end to end: saved once, emitted to the user room', async () => {
    running = createNotificationWorker(realProcessor());
    await running.worker.waitUntilReady();
    await vi.waitFor(async () => expect(await running!.isHealthy()).toBe(true)); // heartbeat condition

    const added = await queue.add(JOB_INVOICE_CREATED, job('inv-1'), {
      jobId: 'invoice-created-inv-1',
    });
    expect(await settle(added)).toBe('completed');

    const saved = await NotificationModel.find({ invoiceId: 'inv-1' });
    expect(saved).toHaveLength(1);
    expect(saved[0]).toMatchObject({
      userId: 'user-42',
      read: false,
      title: 'Invoice created successfully',
    });
    expect(saved[0]!.deliveredAt).toBeInstanceOf(Date);
    expect(emitter.emitToUser).toHaveBeenCalledOnce();
    expect(emitter.emitToUser).toHaveBeenCalledWith(
      'user-42',
      SOCKET_EVENTS.NOTIFICATION_NEW,
      expect.objectContaining({ invoiceId: 'inv-1' }),
    );
    expect(userRoom('user-42')).toBe('user:user-42');
  });

  it('ignores a second job with the same jobId (enqueue idempotency)', async () => {
    const first = await queue.add(JOB_INVOICE_CREATED, job('inv-2'), {
      jobId: 'invoice-created-inv-2',
    });
    const second = await queue.add(JOB_INVOICE_CREATED, job('inv-2'), {
      jobId: 'invoice-created-inv-2',
    });
    expect(second.id).toBe(first.id);
    expect((await queue.getJobCounts('waiting')).waiting).toBe(1);
  });

  it('does not notify twice when the same invoice is processed again (retry / redelivery)', async () => {
    running = createNotificationWorker(realProcessor());
    await settle(await queue.add(JOB_INVOICE_CREATED, job('inv-3'), { jobId: 'a-inv-3' }));
    await settle(await queue.add(JOB_INVOICE_CREATED, job('inv-3'), { jobId: 'b-inv-3' }));

    expect(await NotificationModel.countDocuments({ invoiceId: 'inv-3' })).toBe(1);
    expect(emitter.emitToUser).toHaveBeenCalledOnce();
  });

  it('retries a temporary error with backoff, then completes', async () => {
    let calls = 0;
    const flaky = vi.fn(async (current: Job) => {
      calls += 1;
      if (calls < 3) throw new Error('MongoDB is down (simulated)');
      return realProcessor()(current);
    });
    running = createNotificationWorker(flaky);

    const added = await queue.add(JOB_INVOICE_CREATED, job('inv-4'), {
      jobId: 'invoice-created-inv-4',
    });
    expect(await settle(added)).toBe('completed');
    expect(flaky).toHaveBeenCalledTimes(3);
    expect(await NotificationModel.countDocuments({ invoiceId: 'inv-4' })).toBe(1);
  });

  it('fails invalid job data at once (UnrecoverableError) and keeps it in the failed set', async () => {
    running = createNotificationWorker(realProcessor());
    const added = await queue.add(
      JOB_INVOICE_CREATED,
      { ...job('inv-5'), userId: '' },
      { jobId: 'invoice-created-inv-5' },
    );

    expect(await settle(added)).toBe('failed');
    const failed = await queue.getJob(added.id!);
    expect(failed?.attemptsMade).toBe(1); // no pointless retries
    expect(failed?.failedReason).toMatch(/Invalid job data - userId/);
    expect((await queue.getFailed()).map((f) => f.id)).toContain(added.id);
    expect(emitter.emitToUser).not.toHaveBeenCalled();
  });

  it('keeps a job that fails every attempt in the failed set (never silently dropped)', async () => {
    const broken = vi.fn(async () => {
      throw new Error('still down');
    });
    running = createNotificationWorker(broken);

    const added = await queue.add(JOB_INVOICE_CREATED, job('inv-6'), {
      jobId: 'invoice-created-inv-6',
      attempts: 3,
    });
    expect(await settle(added)).toBe('failed');
    expect(broken).toHaveBeenCalledTimes(3);
    expect((await queue.getJob(added.id!))?.failedReason).toBe('still down');
  });

  it('is healthy only while running with a Redis connection that answers PING', async () => {
    const worker = createNotificationWorker(vi.fn(async () => 'ok'));
    await worker.worker.waitUntilReady();
    await vi.waitFor(async () => expect(await worker.isHealthy()).toBe(true), { timeout: 10_000 });
    await worker.close();
    expect(await worker.isHealthy()).toBe(false);
  });

  it('close() waits for the running job to finish (graceful shutdown)', async () => {
    let finished = false;
    const slow = vi.fn(async () => {
      await new Promise((resolve) => setTimeout(resolve, 500));
      finished = true;
      return 'done';
    });
    const worker = createNotificationWorker(slow);
    const added = await queue.add(JOB_INVOICE_CREATED, job('inv-7'), {
      jobId: 'invoice-created-inv-7',
    });

    await vi.waitFor(() => expect(slow).toHaveBeenCalled(), { timeout: 10_000 });
    await worker.close();

    expect(await worker.isHealthy()).toBe(false); // closed worker: heartbeat stops
    expect(finished).toBe(true);
    expect(await queue.getJobState(added.id!)).toBe('completed');
  });
});
