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
    <div className="rounded-2xl border border-border bg-bg p-4 shadow-sm shadow-black/[0.03] transition-shadow hover:shadow-md sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <span className={cn('flex size-9 items-center justify-center rounded-xl sm:size-11', ACCENTS[accent])}>
          <Icon className="size-4 sm:size-5" aria-hidden />
        </span>
      </div>
      <p className="mt-3 text-xs font-medium sm:mt-4 sm:text-sm text-muted">{label}</p>
      <p className="font-display mt-1 truncate text-base font-bold tabular-nums min-[400px]:text-lg sm:text-xl lg:text-2xl" title={value}>
        {value}
      </p>
      {hint && <p className="mt-1 text-xs text-muted">{hint}</p>}
    </div>
  );
}
