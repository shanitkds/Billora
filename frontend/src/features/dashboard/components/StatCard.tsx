import type { LucideIcon } from 'lucide-react';
import { cn } from '../../../lib/cn';

type Accent = 'primary' | 'success' | 'warning' | 'danger';

const ACCENTS: Record<Accent, string> = {
  primary: 'bg-primary-soft text-primary',
  success: 'bg-success-soft text-success',
  warning: 'bg-warning-soft text-warning',
  danger: 'bg-danger-soft text-danger',
};

interface StatCardProps {
  label: string;
  value: string;
  hint?: string;
  icon: LucideIcon;
  accent?: Accent;
}

export function StatCard({ label, value, hint, icon: Icon, accent = 'primary' }: StatCardProps) {
  return (
    <div className="rounded-2xl border border-border bg-bg p-5 shadow-sm shadow-black/[0.03] transition-shadow hover:shadow-md">
      <div className="flex items-start justify-between gap-3">
        <span className={cn('flex size-11 items-center justify-center rounded-xl', ACCENTS[accent])}>
          <Icon className="size-5" aria-hidden />
        </span>
      </div>
      <p className="mt-4 text-sm font-medium text-muted">{label}</p>
      <p className="font-display mt-1 truncate text-xl font-bold tabular-nums sm:text-2xl" title={value}>
        {value}
      </p>
      {hint && <p className="mt-1 text-xs text-muted">{hint}</p>}
    </div>
  );
}
