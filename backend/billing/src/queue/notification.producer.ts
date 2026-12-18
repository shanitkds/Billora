import { JOB_INVOICE_CREATED, NOTIFICATION_QUEUE } from '../lib/constants';
import type { InvoiceCreatedJob } from '../lib/types';
import { errorText } from '../lib/logger';
import { Queue } from 'bullmq';
import { createQueueConnection, logger } from '../config';

const connection = createQueueConnection();

export const notificationQueue = new Queue<InvoiceCreatedJob>(NOTIFICATION_QUEUE, {
  connection,
  defaultJobOptions: {
    attempts: 5, // automatic retries…
    backoff: { type: 'exponential', delay: 2000 }, // …after 2s, 4s, 8s, 16s
    removeOnComplete: 1000, // keep the last 1000 completed jobs
    removeOnFail: false, // keep failed jobs for inspection
  },
});

notificationQueue.on('error', (err) => {
  // While Redis is down the queue repeats the connection error on every retry;
  // that outage is already logged once by the Redis client (lib/redis.ts).
  if (connection.status !== 'ready') return;
  logger.error({ err: errorText(err) }, 'Queue error');
});

/** BullMQ's add() waits forever while Redis is down; never hold a request longer than this. */
const ENQUEUE_TIMEOUT_MS = 3000;

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  let timer: NodeJS.Timeout | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(`Timed out after ${ms} ms`)), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

/**
 * Enqueues the "invoice created" notification and returns whether it is queued.
 * The fixed jobId makes the enqueue idempotent – BullMQ ignores a second job
 * with the same id. Errors are logged, never thrown: the invoice is already
 * saved and the user should still get a success response.
 * `true` = the job is in Redis (a stopped worker processes it when it starts).
 */
export async function enqueueInvoiceCreated(data: InvoiceCreatedJob): Promise<boolean> {
  const jobId = `invoice-created-${data.invoiceId}`;

  if (connection.status !== 'ready') {
    logger.warn({ jobId }, 'Redis unavailable - notification job not enqueued');
    return false;
  }

  try {
    await withTimeout(
      notificationQueue.add(JOB_INVOICE_CREATED, data, { jobId }),
      ENQUEUE_TIMEOUT_MS,
    );
    logger.info({ jobId }, 'Notification job enqueued');
    return true;
  } catch (err) {
    logger.error({ err: errorText(err), jobId }, 'Failed to enqueue notification job');
    return false;
  }
}

/** "up" while the queue's Redis connection is ready (reported by /health). */
export function queueStatus(): 'up' | 'down' {
  return connection.status === 'ready' ? 'up' : 'down';
}

export async function closeQueue(): Promise<void> {
  await notificationQueue.close();
  connection.disconnect();
}
