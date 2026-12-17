'use client';

import { Bell, CheckCheck } from 'lucide-react';
import Link from 'next/link';
import { getErrorMessage } from '../../api/errors';
import { useMarkAllRead, useNotifications } from '../../features/notifications/api';
import { useToast } from '../../providers/ToastProvider';
import { NotificationItem } from '../../features/notifications/components/NotificationItem';
import { Dropdown } from '../ui/Dropdown';
import { Skeleton } from '../ui/Skeleton';

export function NotificationBell() {
  const { data, isLoading } = useNotifications();
  const markAllRead = useMarkAllRead();
  const toast = useToast();
  const unread = data?.unreadCount ?? 0;
  const latest = data?.items.slice(0, 5) ?? [];

  return (
    <Dropdown
      className="w-[min(22rem,calc(100vw-2rem))]"
      trigger={(props) => (
        <button
          type="button"
          {...props}
          aria-label={unread ? `Notifications, ${unread} unread` : 'Notifications'}
          className="focus-ring relative rounded-lg p-2 text-muted transition-colors hover:bg-surface hover:text-text"
        >
          <Bell className="size-5" aria-hidden />
          {unread > 0 && (
            <span className="absolute top-1 right-1 flex min-w-4 items-center justify-center rounded-full bg-danger px-1 text-[10px] leading-4 font-bold text-white ring-2 ring-bg">
              {unread > 9 ? '9+' : unread}
            </span>
          )}
        </button>
      )}
    >
      {(close) => (
        <div>
          <div className="flex items-center justify-between border-b border-border px-4 py-3">
            <p className="font-display text-sm font-semibold">Notifications</p>
            <button
              type="button"
              onClick={() =>
                markAllRead.mutate(undefined, {
                  onSuccess: () => toast.success('All notifications marked as read'),
                  onError: (error) => toast.error('Could not mark as read', getErrorMessage(error)),
                })
              }
              disabled={unread === 0 || markAllRead.isPending}
              className="focus-ring inline-flex items-center gap-1 rounded-md text-xs font-medium text-primary hover:underline disabled:text-muted disabled:no-underline"
            >
              <CheckCheck className="size-3.5" aria-hidden />
              Mark all read
            </button>
          </div>
          <div className="max-h-80 overflow-y-auto">
            {isLoading ? (
              <div className="space-y-3 p-4">
                <Skeleton className="h-10" />
                <Skeleton className="h-10" />
              </div>
            ) : latest.length === 0 ? (
              <p className="px-4 py-8 text-center text-sm text-muted">You&apos;re all caught up.</p>
            ) : (
              <ul className="divide-y divide-border">
                {latest.map((notification) => (
                  <li key={notification.id}>
                    <NotificationItem notification={notification} onNavigate={close} compact />
                  </li>
                ))}
              </ul>
            )}
          </div>
          <Link
            href="/notifications"
            onClick={close}
            className="focus-ring block rounded-b-xl border-t border-border px-4 py-2.5 text-center text-sm font-medium text-primary hover:bg-surface"
          >
            View all notifications
          </Link>
        </div>
      )}
    </Dropdown>
  );
}
