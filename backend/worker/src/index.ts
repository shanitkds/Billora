import { JOB_INVOICE_CREATED, NOTIFICATION_QUEUE } from './lib/constants';
import type { InvoiceCreatedJob } from './lib/types';
import { exitOnStartupError, onShutdown } from './lib/lifecycle';
import { errorText } from './lib/logger';
import { Worker, type Job } from 'bullmq';
import { connectDb, createQueueConnection, disconnectDb, env, logger } from './config';
import { createInvoiceCreatedProcessor } from './processors/invoice-created.processor';
import { createUserEmitter } from './socket-emitter';

async function main(): Promise<void> {
  await connectDb();

  const { userEmitter, close: closeEmitter } = createUserEmitter(env.REDIS_URL, logger);

  // One processor per job name – add new job types here.
  const processors: Record<string, (job: Job<InvoiceCreatedJob>) => Promise<unknown>> = {
    [JOB_INVOICE_CREATED]: createInvoiceCreatedProcessor({ emitter: userEmitter, logger }),
  };

  const connection = createQueueConnection();

  const worker = new Worker<InvoiceCreatedJob>(
    NOTIFICATION_QUEUE,
    async (job) => {
      const processor = processors[job.name];
      if (!processor) throw new Error(`No processor for job "${job.name}"`);
      return processor(job);
    },
    { connection, concurrency: env.WORKER_CONCURRENCY },
  );

  /* ───────── Job logging ───────── */
  worker.on('active', (job) => {
    logger.info({ jobId: job.id, name: job.name, attempt: job.attemptsMade + 1 }, 'Job started');
  });
  worker.on('completed', (job, result) => {
    logger.info({ jobId: job.id, name: job.name, result }, 'Job completed');
  });
  worker.on('failed', (job, err) => {
    const maxAttempts = job?.opts.attempts ?? 1;
    const willRetry = job ? job.attemptsMade < maxAttempts : false;
    const details = {
      jobId: job?.id,
      name: job?.name,
      attempt: job?.attemptsMade,
      maxAttempts,
      err: err.message,
    };
    if (willRetry) logger.warn(details, 'Job failed - will retry');
    else logger.error(details, 'Job failed permanently - kept in failed set');
  });
  worker.on('error', (err) => {
    // Connection errors repeat on every retry; the Redis client logs the outage once.
    if (connection.status !== 'ready') return;
    logger.error({ err: errorText(err) }, 'Worker error');
  });

  logger.info({ queue: NOTIFICATION_QUEUE, concurrency: env.WORKER_CONCURRENCY }, 'Worker ready');

  onShutdown(logger, async () => {
    await worker.close(); // waits for running jobs to finish
    connection.disconnect();
    closeEmitter();
    await disconnectDb();
  });
}

main().catch(exitOnStartupError(logger));
