import { formatMoney } from '../../../lib/money';

interface PaidProgressProps {
  paid: number;
  unpaid: number;
  title?: string;
}

/** Paid vs unpaid share of the total billed (integer paise in, percentage only for display). */
export function PaidProgress({ paid, unpaid, title = 'Collection progress' }: PaidProgressProps) {
  const total = paid + unpaid;
  const percent = total === 0 ? 0 : Math.round((paid / total) * 100);
  // Never show "0%" when something has been paid, or "100%" while something is still unpaid.
  const label = paid > 0 && percent === 0 ? '<1' : unpaid > 0 && percent === 100 ? '>99' : String(percent);

  return (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-sm font-medium">{title}</p>
        <p className="font-display text-sm font-semibold tabular-nums">{label}% collected</p>
      </div>
      <div
        className="mt-3 flex h-3 overflow-hidden rounded-full bg-warning-soft"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
        aria-label="Share of billed amount that is paid"
      >
        <div className="rounded-full bg-success transition-[width] duration-500" style={{ width: `${percent}%` }} />
      </div>
      <div className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-sm">
        <span className="inline-flex items-center gap-2">
          <span className="size-2.5 rounded-full bg-success" aria-hidden />
          Paid <span className="font-semibold tabular-nums">{formatMoney(paid)}</span>
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="size-2.5 rounded-full bg-warning" aria-hidden />
          Unpaid <span className="font-semibold tabular-nums">{formatMoney(unpaid)}</span>
        </span>
      </div>
    </div>
  );
}
