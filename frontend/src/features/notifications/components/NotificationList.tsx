'use client';

import { BellOff, CheckCheck } from 'lucide-react';
import { Button } from '../../../components/ui/Button';
import { Card, CardHeader, CardTitle } from '../../../components/ui/Card';
import { EmptyState } from '../../../components/ui/EmptyState';
import { ErrorState } from '../../../components/ui/ErrorState';
import { TableSkeleton } from '../../../components/ui/Skeleton';
import { useToast } from '../../../providers/ToastProvider';
import { getErrorMessage } from '../../../api/errors';
import type { Notification } from '../../../services/types';
import { useMarkAllRead, useNotifications } from '../api';
import { NotificationItem } from './NotificationItem';

/** Today / Earlier groups. */
function groupByDay(items: Notification[]) {
  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);
  const today = items.filter((item) => new Date(item.createdAt) >= startOfToday);
  const earlier = items.filter((item) => new Date(item.createdAt) < startOfToday);
  return [
    { label: 'Today', items: today },
    { label: 'Earlier', items: earlier },
  ].filter((group) => group.items.length > 0);
}

export function NotificationList() {
  const { data, isLoading, error, refetch } = useNotifications();
  const markAllRead = useMarkAllRead();
  const toast = useToast();
  const unread = data?.unreadCount ?? 0;

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          All notifications
          {unread > 0 && <span className="ml-2 text-sm font-normal text-muted">{unread} unread</span>}
        </CardTitle>
        <Button
          variant="outline"
          size="sm"
          leftIcon={<CheckCheck className="size-4" aria-hidden />}
          disabled={unread === 0}
          loading={markAllRead.isPending}
          onClick={() =>
            markAllRead.mutate(undefined, {
              onSuccess: () => toast.success('All notifications marked as read'),
              onError: (err) => toast.error('Could not mark as read', getErrorMessage(err)),
            })
          }
        >
          Mark all read
        </Button>
      </CardHeader>

      {isLoading ? (
        <TableSkeleton rows={5} columns={2} />
      ) : error ? (
        <ErrorState error={error} onRetry={() => refetch()} />
      ) : !data || data.items.length === 0 ? (
        <EmptyState
          icon={BellOff}
          title="You're all caught up"
          description="New invoices you create will show up here."
        />
      ) : (
        groupByDay(data.items).map((group) => (
          <section key={group.label} aria-labelledby={`group-${group.label}`}>
            <h3
              id={`group-${group.label}`}
              className="border-b border-border bg-surface px-5 py-2 text-xs font-semibold tracking-wide text-muted uppercase"
            >
              {group.label}
            </h3>
            <ul className="divide-y divide-border">
              {group.items.map((notification) => (
                <li key={notification.id}>
                  <NotificationItem notification={notification} />
                </li>
              ))}
            </ul>
          </section>
        ))
      )}
    </Card>
  );
}
