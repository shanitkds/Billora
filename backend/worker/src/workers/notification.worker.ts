import { NOTIFICATION_QUEUE } from '../lib/constants';
import { errorText } from '../lib/logger';
import { closeRedis } from '../lib/redis';
import { UnrecoverableError, Worker, type Job } from 'bullmq';
import { createQueueConnection, env, logger } from '../config';

type Processor = (job: Job) => Promise<unknown>;

/**
 * The BullMQ worker on the `notifications` queue: takes jobs from Redis, runs
 * them through the processor, and logs every step of a job's life.
 * Retries and backoff are set by the producer (billing `defaultJobOptions`).
 */
export function createNotificationWorker(processor: Processor) {
  const connection = createQueueConnection();

  const worker = new Worker(NOTIFICATION_QUEUE, processor, {
    connection,
    concurrency: env.WORKER_CONCURRENCY,
  });

  worker.on('active', (job) => {
    logger.info({ jobId: job.id, jobName: job.name, attempt: job.attemptsMade + 1 }, 'Job started');
  });

  worker.on('completed', (job, result) => {
    const durationMs =
      job.finishedOn && job.processedOn ? job.finishedOn - job.processedOn : undefined;
    logger.info({ jobId: job.id, jobName: job.name, durationMs, result }, 'Job completed');
  });

  worker.on('failed', (job, err) => {
    const maxAttempts = job?.opts.attempts ?? 1;
    const attempt = job?.attemptsMade ?? 0;
    const unrecoverable = err instanceof UnrecoverableError || err.name === 'UnrecoverableError';
    const willRetry = !unrecoverable && attempt < maxAttempts;
    const details = {
      jobId: job?.id,
      jobName: job?.name,
      attempt,
      maxAttempts,
      willRetry,
      err: err.message,
    };
    if (willRetry) logger.warn(details, 'Job failed - will retry');
    else logger.error(details, 'Job failed permanently - kept in failed set');
  });

  // A worker died mid-job (crash, forced exit): BullMQ re-queues it, and idempotency makes that safe.
  worker.on('stalled', (jobId) => {
    logger.warn({ jobId }, 'Job stalled - will be processed again');
  });

  worker.on('error', (err) => {
    // Connection errors repeat on every retry; the Redis client logs the outage once.
    if (connection.status !== 'ready') return;
    logger.error({ err: errorText(err) }, 'Worker error');
  });

  logger.info({ queue: NOTIFICATION_QUEUE, concurrency: env.WORKER_CONCURRENCY }, 'Worker ready');

  return {
    worker,
    /** Can take jobs right now: the worker runs and its Redis connection is up (heartbeat). */
    isHealthy: () => worker.isRunning() && connection.status === 'ready',
    /** Stops taking new jobs, waits for running ones to finish, then closes Redis. */
    close: async () => {
      await worker.close();
      await closeRedis(connection);
    },
  };
}
