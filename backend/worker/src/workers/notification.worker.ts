import { NOTIFICATION_QUEUE } from '../lib/constants';
import { errorText } from '../lib/logger';
import { closeRedis } from '../lib/redis';
import { UnrecoverableError, Worker, type Job } from 'bullmq';
import { createQueueConnection, env, logger } from '../config';

type Processor = (job: Job) => Promise<unknown>;

/** Health probe: Redis must answer PING within this time (well under the 10 s heartbeat). */
const HEALTH_PING_TIMEOUT_MS = 3_000;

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

  /**
   * A real round-trip, not just the client's own `status`: a half-open TCP connection or a
   * stuck Redis still reads "ready". Skipped while not ready, because with
   * `maxRetriesPerRequest: null` the command would only wait in the offline queue.
   */
  const redisAnswers = async (): Promise<boolean> => {
    if (connection.status !== 'ready') return false;
    let timer: NodeJS.Timeout | undefined;
    const timeout = new Promise<'timeout'>((resolve) => {
      timer = setTimeout(() => resolve('timeout'), HEALTH_PING_TIMEOUT_MS);
    });
    try {
      return (await Promise.race([connection.ping(), timeout])) === 'PONG';
    } catch {
      return false;
    } finally {
      clearTimeout(timer);
    }
  };

  logger.info({ queue: NOTIFICATION_QUEUE, concurrency: env.WORKER_CONCURRENCY }, 'Worker ready');

  return {
    worker,
    /**
     * Can take jobs right now (drives the heartbeat / Docker healthcheck): the BullMQ worker
     * is running, and its Redis connection is ready and answers PING in time.
     */
    isHealthy: async () => worker.isRunning() && (await redisAnswers()),
    /** Stops taking new jobs, waits for running ones to finish, then closes Redis. */
    close: async () => {
      await worker.close();
      await closeRedis(connection);
    },
  };
}
