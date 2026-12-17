import { describe, expect, it, vi } from 'vitest';
import { UnrecoverableError, type Job } from 'bullmq';
import { pino } from 'pino';
import { JOB_INVOICE_CREATED } from '../lib/constants';
import { createNotificationProcessor } from './notification.processor';

const logger = pino({ level: 'silent' });

const validData = {
  invoiceId: 'inv-1',
  userId: 'user-1',
  invoiceNumber: 'INV-0001',
  customerName: 'Acme',
  total: 12_345,
};

function fakeJob(name: string, data: unknown): Job {
  return { id: '1', name, data, attemptsMade: 0 } as Job;
}

function setup() {
  const handleInvoiceCreated = vi.fn(async () => ({ notificationId: 'n-1', emitted: true }));
  const processor = createNotificationProcessor({ service: { handleInvoiceCreated }, logger });
  return { processor, handleInvoiceCreated };
}

describe('notification.processor', () => {
  it('passes valid job data to the service once', async () => {
    const { processor, handleInvoiceCreated } = setup();

    await expect(processor(fakeJob(JOB_INVOICE_CREATED, validData))).resolves.toEqual({
      notificationId: 'n-1',
      emitted: true,
    });
    expect(handleInvoiceCreated).toHaveBeenCalledOnce();
    expect(handleInvoiceCreated).toHaveBeenCalledWith(validData, expect.anything());
  });

  it.each([
    ['missing userId', { ...validData, userId: undefined }],
    ['empty invoiceId', { ...validData, invoiceId: '' }],
    ['non-integer total (paise)', { ...validData, total: 12.5 }],
    ['negative total', { ...validData, total: -1 }],
    ['no data at all', undefined],
  ])('rejects %s with UnrecoverableError (no retry)', async (_case, data) => {
    const { processor, handleInvoiceCreated } = setup();

    await expect(processor(fakeJob(JOB_INVOICE_CREATED, data))).rejects.toBeInstanceOf(
      UnrecoverableError,
    );
    expect(handleInvoiceCreated).not.toHaveBeenCalled();
  });

  it('rejects an unknown job name with UnrecoverableError', async () => {
    const { processor } = setup();

    await expect(processor(fakeJob('invoice.deleted', validData))).rejects.toBeInstanceOf(
      UnrecoverableError,
    );
  });

  it('rethrows a temporary service error unchanged so BullMQ retries it', async () => {
    const { processor, handleInvoiceCreated } = setup();
    handleInvoiceCreated.mockRejectedValueOnce(new Error('Mongo down'));

    const error = await processor(fakeJob(JOB_INVOICE_CREATED, validData)).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(Error);
    expect(error).not.toBeInstanceOf(UnrecoverableError);
  });
});
