import { AlertTriangle, Clock, Lock } from 'lucide-react';
import type { ComponentProps } from 'react';
import { cn } from '../../lib/cn';
import { isPastDate } from '../../lib/format';
import type { Invoice } from '../../services/types';

export type BadgeTone = 'neutral' | 'primary' | 'success' | 'warning' | 'danger';

const TONES: Record<BadgeTone, string> = {
  neutral: 'bg-surface-strong text-muted',
  primary: 'bg-primary-soft text-primary',
  success: 'bg-success-soft text-success',
  warning: 'bg-warning-soft text-warning',
  danger: 'bg-danger-soft text-danger',
};

export function Badge({ tone = 'neutral', className, ...props }: ComponentProps<'span'> & { tone?: BadgeTone }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap',
        TONES[tone],
        className,
      )}
      {...props}
    />
  );
}

export type DisplayStatus = 'PAID' | 'UNPAID' | 'OVERDUE';

/** UNPAID + due date in the past = OVERDUE (display only; the server stores UNPAID/PAID). */
export function getDisplayStatus(invoice: Pick<Invoice, 'status' | 'dueDate'>): DisplayStatus {
  if (invoice.status === 'PAID') return 'PAID';
  return isPastDate(invoice.dueDate) ? 'OVERDUE' : 'UNPAID';
}

const STATUS: Record<DisplayStatus, { tone: BadgeTone; label: string; icon: typeof Lock }> = {
  PAID: { tone: 'success', label: 'Paid', icon: Lock },
  UNPAID: { tone: 'warning', label: 'Unpaid', icon: Clock },
  OVERDUE: { tone: 'danger', label: 'Overdue', icon: AlertTriangle },
};

/** Coloured status pill with an icon (colour is never the only signal). */
export function StatusBadge({ invoice, className }: { invoice: Pick<Invoice, 'status' | 'dueDate'>; className?: string }) {
  const { tone, label, icon: Icon } = STATUS[getDisplayStatus(invoice)];
  return (
    <Badge tone={tone} className={className}>
      <Icon className="size-3" aria-hidden />
      {label}
    </Badge>
  );
}
