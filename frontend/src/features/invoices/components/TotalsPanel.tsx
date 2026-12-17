import type { ReactNode } from 'react';
import { formatMoney } from '../../../lib/money';

interface TotalsPanelProps {
  subtotal: number;
  total: number;
  itemCount: number;
  /** Save / cancel buttons. */
  actions?: ReactNode;
}

/** Live totals beside the form (sticky on desktop). Values are integer paise. */
export function TotalsPanel({ subtotal, total, itemCount, actions }: TotalsPanelProps) {
  return (
    <div className="rounded-2xl border border-border bg-bg p-5 shadow-sm">
      <h2 className="font-display text-base font-semibold">Summary</h2>
      <dl className="mt-4 space-y-2.5 text-sm">
        <div className="flex justify-between gap-4">
          <dt className="text-muted">Line items</dt>
          <dd className="tabular-nums">{itemCount}</dd>
        </div>
        <div className="flex justify-between gap-4">
          <dt className="text-muted">Subtotal</dt>
          <dd className="tabular-nums">{formatMoney(subtotal)}</dd>
        </div>
        <div className="flex justify-between gap-4 border-t border-dashed border-border pt-3">
          <dt className="font-semibold">Total</dt>
          <dd className="font-display text-xl font-bold text-primary tabular-nums" aria-live="polite">
            {formatMoney(total)}
          </dd>
        </div>
      </dl>
      <p className="mt-3 text-xs text-muted">Final amounts are recalculated by the server when you save.</p>
      {actions && <div className="mt-5 flex flex-col gap-2">{actions}</div>}
    </div>
  );
}
