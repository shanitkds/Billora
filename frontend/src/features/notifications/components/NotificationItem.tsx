import { FileText } from 'lucide-react';
import Link from 'next/link';
import { cn } from '../../../lib/cn';
import { formatRelative } from '../../../lib/format';
import type { Notification } from '../../../services/types';

interface NotificationItemProps {
  notification: Notification;
  onNavigate?: () => void;
  /** Tighter layout for the bell dropdown. */
  compact?: boolean;
}

export function NotificationItem({ notification, onNavigate, compact }: NotificationItemProps) {
  const content = (
    <>
      <span
        className={cn(
          'flex shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary',
          compact ? 'size-8' : 'size-10',
        )}
      >
        <FileText className={compact ? 'size-4' : 'size-5'} aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <span className={cn('block text-sm', notification.read ? 'font-medium' : 'font-semibold')}>{notification.title}</span>
        <span className="block text-sm text-muted">{notification.message}</span>
        <time dateTime={notification.createdAt} className="mt-0.5 block text-xs text-muted">
          {formatRelative(notification.createdAt)}
        </time>
      </span>
      {!notification.read && (
        <span className="mt-1.5 size-2 shrink-0 rounded-full bg-primary">
          <span className="sr-only">Unread</span>
        </span>
      )}
    </>
  );

  const classes = cn(
    'flex items-start gap-3 text-left transition-colors',
    compact ? 'px-4 py-3' : 'px-5 py-4',
    !notification.read && 'bg-primary-soft/40',
  );

  if (!notification.invoiceId) return <div className={classes}>{content}</div>;

  return (
    <Link href={`/invoices/${notification.invoiceId}`} onClick={onNavigate} className={cn(classes, 'focus-ring hover:bg-surface')}>
      {content}
    </Link>
  );
}
