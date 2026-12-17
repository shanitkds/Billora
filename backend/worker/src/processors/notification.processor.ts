import { JOB_INVOICE_CREATED } from '../lib/constants';
import type { Logger } from '../lib/logger';
import { UnrecoverableError, type Job } from 'bullmq';
import { z } from 'zod';
import type { NotificationResult, NotificationService } from '../services/notification.service';

interface Dependencies {
  service: NotificationService;
  logger: Logger;
}

/** Payload of an "invoice.created" job (built by billing's notification.producer). */
const invoiceCreatedJobSchema = z.object({
  invoiceId: z.string().min(1),
  userId: z.string().min(1),
  invoiceNumber: z.string().min(1),
  customerName: z.string().min(1),
  total: z.number().int().nonnegative(), // paise
});

/**
 * Checks the job and sends it to the right service method.
 *
 * Bad input can never succeed, so it throws BullMQ's `UnrecoverableError`:
 * the job fails at once (no pointless retries) and stays in the failed set.
 * Any other error (Mongo/Redis down) is rethrown as-is → BullMQ retries it.
 *
 * New job type = one schema + one entry in `handlers` + one service method.
 */
export function createNotificationProcessor({ service, logger }: Dependencies) {
  const handlers: Record<string, (data: unknown, log: Logger) => Promise<NotificationResult>> = {
    [JOB_INVOICE_CREATED]: (data, log) =>
      service.handleInvoiceCreated(parseJobData(invoiceCreatedJobSchema, data), log),
  };

  return async (job: Job): Promise<NotificationResult> => {
    const log = logger.child({ jobId: job.id, jobName: job.name, attempt: job.attemptsMade + 1 });

    const handler = handlers[job.name];
    if (!handler) throw new UnrecoverableError(`No handler for job "${job.name}"`);

    return handler(job.data, log);
  };
}

/** Field names and rules only; the values (customer names, amounts) never reach the logs. */
function parseJobData<T>(schema: z.ZodType<T>, data: unknown): T {
  const result = schema.safeParse(data);
  if (!result.success) {
    const fields = result.error.issues.map((issue) => `${issue.path.join('.') || '(root)'}: ${issue.message}`);
    throw new UnrecoverableError(`Invalid job data - ${fields.join('; ')}`);
  }
  return result.data;
}
