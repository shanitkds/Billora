import { SOCKET_EVENTS } from '../lib/constants';
import type { InvoiceCreatedJob } from '../lib/types';
import type { Logger } from '../lib/logger';
import { NotificationModel } from '../models/notification.model';
import type { Job } from 'bullmq';
import type { UserEmitter } from '../socket-emitter';
import { invoiceCreatedContent, toNotificationDto } from '../utils/notificationHelper';

interface Dependencies {
  emitter: UserEmitter;
  logger: Logger;
}

/**
 * Handles "invoice.created": save the notification, then push it to the user.
 *
 * Safe to retry (idempotent):
 *  - The notification is upserted by a unique `dedupeKey`, so a retry finds the
 *    existing document instead of inserting a second one.
 *  - `deliveredAt` records that the socket event was sent, so a retry after a
 *    successful emit does not notify the user twice.
 */
export function createInvoiceCreatedProcessor({ emitter, logger }: Dependencies) {
  return async (job: Job<InvoiceCreatedJob>) => {
    const { invoiceId, userId } = job.data;
    const dedupeKey = `invoice-created-${invoiceId}`;

    const notification = await NotificationModel.findOneAndUpdate(
      { dedupeKey },
      {
        $setOnInsert: {
          userId,
          type: 'INVOICE_CREATED',
          ...invoiceCreatedContent(job.data),
          invoiceId,
          read: false,
        },
      },
      { upsert: true, returnDocument: 'after' },
    );

    if (notification.deliveredAt) {
      logger.info({ jobId: job.id, dedupeKey }, 'Notification already delivered - skipping');
      return { notificationId: notification.id as string, emitted: false };
    }

    const payload = toNotificationDto(notification);
    emitter.emitToUser(userId, SOCKET_EVENTS.NOTIFICATION_NEW, payload);

    notification.deliveredAt = new Date();
    await notification.save();

    return { notificationId: payload.id, emitted: true };
  };
}
