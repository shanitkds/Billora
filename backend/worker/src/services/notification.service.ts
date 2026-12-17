import { SOCKET_EVENTS } from '../lib/constants';
import type { Logger } from '../lib/logger';
import { formatMoney } from '../lib/money';
import type { InvoiceCreatedJob, NotificationDto } from '../lib/types';
import { NotificationModel, type NotificationDocument } from '../models/notification.model';
import type { UserEmitter } from '../socket/socket.emitter';

export interface NotificationResult {
  notificationId: string;
  /** false = it was already delivered by an earlier attempt. */
  emitted: boolean;
}

interface Dependencies {
  emitter: UserEmitter;
}

type NotificationFields = Pick<
  NotificationDocument,
  'userId' | 'type' | 'title' | 'message' | 'invoiceId'
>;

/**
 * Notification business logic: build → save once → push to the user.
 *
 * Safe to retry (idempotent):
 *  - Saved by a unique `dedupeKey` with `$setOnInsert`, so a retry finds the
 *    existing document instead of inserting a second one.
 *  - `deliveredAt` records that the socket event was sent, so a retry after a
 *    successful emit does not notify the user twice.
 * Delivery is at-least-once: a crash between the emit and saving `deliveredAt`
 * can re-emit, and the browser ignores ids it has already shown.
 *
 * Errors (Mongo down, …) are thrown so BullMQ retries the job.
 */
export function createNotificationService({ emitter }: Dependencies) {
  async function handleInvoiceCreated(
    data: InvoiceCreatedJob,
    log: Logger,
  ): Promise<NotificationResult> {
    const { invoiceId, invoiceNumber, customerName, total, userId } = data;

    const notification = await saveOnce(`invoice-created-${invoiceId}`, {
      userId,
      type: 'INVOICE_CREATED',
      title: 'Invoice created successfully',
      message: `${invoiceNumber} · ${customerName} · ${formatMoney(total)}`,
      invoiceId,
    });

    if (notification.deliveredAt) {
      log.info({ notificationId: notification.id }, 'Notification already delivered - skipping');
      return { notificationId: notification.id as string, emitted: false };
    }

    const payload = toNotificationDto(notification);
    emitter.emitToUser(userId, SOCKET_EVENTS.NOTIFICATION_NEW, payload);

    notification.deliveredAt = new Date();
    await notification.save();

    return { notificationId: payload.id, emitted: true };
  }

  return { handleInvoiceCreated };
}

export type NotificationService = ReturnType<typeof createNotificationService>;

/**
 * Inserts the notification the first time; afterwards returns the existing one.
 * If two attempts insert at the same moment, the unique index rejects the second
 * (E11000) and we read the winner's document instead.
 */
async function saveOnce(
  dedupeKey: string,
  fields: NotificationFields,
): Promise<NotificationDocument> {
  try {
    return await NotificationModel.findOneAndUpdate(
      { dedupeKey },
      { $setOnInsert: { ...fields, read: false } },
      { upsert: true, returnDocument: 'after' },
    );
  } catch (err) {
    if (!isDuplicateKeyError(err)) throw err;
    const existing = await NotificationModel.findOne({ dedupeKey });
    if (!existing) throw err;
    return existing;
  }
}

function isDuplicateKeyError(err: unknown): boolean {
  return (err as { code?: unknown } | null)?.code === 11000;
}

/** Socket payload sent to the browser (same shape as the billing API's notification). */
export function toNotificationDto(notification: NotificationDocument): NotificationDto {
  return {
    id: notification.id as string,
    type: notification.type,
    title: notification.title,
    message: notification.message,
    invoiceId: notification.invoiceId ?? undefined,
    read: notification.read,
    createdAt: (notification.get('createdAt') as Date).toISOString(),
  };
}
