import { NotificationModel } from '../models/notification.model';

const LIST_LIMIT = 20;

export async function listNotifications(userId: string) {
  const [items, unreadCount] = await Promise.all([
    NotificationModel.find({ userId }).sort({ createdAt: -1 }).limit(LIST_LIMIT),
    NotificationModel.countDocuments({ userId, read: false }),
  ]);
  return { items, unreadCount };
}

export async function markAllNotificationsRead(userId: string): Promise<void> {
  await NotificationModel.updateMany({ userId, read: false }, { $set: { read: true } });
}
