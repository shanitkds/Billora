import { api } from '../api/apiClient';
import type { NotificationList } from './types';

const BASE = '/billing/notifications';

/** Latest 20 notifications plus the unread count. */
export async function list(): Promise<NotificationList> {
  const { data } = await api.get<NotificationList>(BASE);
  return data;
}

/** Marks all of the user's notifications as read. */
export async function markRead(): Promise<void> {
  await api.patch<{ updated: true }>(`${BASE}/read-all`);
}
