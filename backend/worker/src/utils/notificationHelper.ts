import { formatMoney } from '../lib/money';
import type { InvoiceCreatedJob, NotificationDto } from '../lib/types';
import type { NotificationDocument } from '../models/notification.model';

/** Title + message shown in the toast and the bell list. */
export function invoiceCreatedContent({ invoiceNumber, customerName, total }: InvoiceCreatedJob) {
  return {
    title: 'Invoice created successfully',
    message: `${invoiceNumber} · ${customerName} · ${formatMoney(total)}`,
  };
}

/** Socket payload sent to the browser. */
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
