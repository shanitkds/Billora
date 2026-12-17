'use client';

import { CheckCircle2, Clock } from 'lucide-react';
import { useState } from 'react';
import { Card, CardDescription, CardHeader, CardTitle } from '../../../components/ui/Card';
import { Table, TBody, TD, TH, THead, TR } from '../../../components/ui/Table';
import { Tabs } from '../../../components/ui/Tabs';
import { cn } from '../../../lib/cn';
import { formatMoney, formatMoneyCompact } from '../../../lib/money';
import type { MonthlyTotals } from '../../../services/types';

type View = 'chart' | 'table';

const TICK_COUNT = 4;
const PLOT_HEIGHT = 200; // px

/** "2026-07" → "Jul" / "July 2026" (the key is a calendar month, so format it in UTC). */
function monthLabel(key: string, long = false): string {
  const [year, month] = key.split('-').map(Number) as [number, number];
  return new Intl.DateTimeFormat('en-IN', {
    month: long ? 'long' : 'short',
    year: long ? 'numeric' : undefined,
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(year, month - 1, 1)));
}

/** A clean axis step in paise (1, 2 or 5 × 10ⁿ rupees) so ticks read ₹0 / ₹5K / ₹10K … */
function niceStep(max: number): number {
  const raw = Math.max(100, Math.ceil(max / TICK_COUNT));
  let magnitude = 100;
  while (magnitude * 10 <= raw) magnitude *= 10;
  return [1, 2, 5, 10].map((factor) => factor * magnitude).find((step) => step >= raw)!;
}

/**
 * "Billing by month": one stacked column per month, paid at the baseline and unpaid on top
 * (column height = billed). Hover or focus a column for its numbers; "Table" shows them all.
 */
export function MonthlyChart({ months }: { months: MonthlyTotals[] }) {
  const [view, setView] = useState<View>('chart');
  const isEmpty = months.every((month) => month.billed === 0);

  return (
    <Card className="flex flex-col">
      <CardHeader className="flex-wrap gap-3">
        <div>
          <CardTitle>Billing by month</CardTitle>
          <CardDescription>Last 6 months, by invoice date</CardDescription>
        </div>
        <Tabs
          label="Show as"
          value={view}
          onChange={setView}
          items={[
            { value: 'chart', label: 'Chart' },
            { value: 'table', label: 'Table' },
          ]}
        />
      </CardHeader>

      {view === 'table' ? <MonthlyTable months={months} /> : <ColumnChart months={months} isEmpty={isEmpty} />}
    </Card>
  );
}

function Legend() {
  return (
    <div className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-muted">
      <span className="inline-flex items-center gap-1.5">
        <span className="size-2.5 rounded-[3px] bg-chart-paid" aria-hidden />
        <CheckCircle2 className="size-3.5" aria-hidden />
        Paid
      </span>
      <span className="inline-flex items-center gap-1.5">
        <span className="size-2.5 rounded-[3px] bg-chart-unpaid" aria-hidden />
        <Clock className="size-3.5" aria-hidden />
        Unpaid
      </span>
    </div>
  );
}

function ColumnChart({ months, isEmpty }: { months: MonthlyTotals[]; isEmpty: boolean }) {
  const [active, setActive] = useState<string | null>(null);
  const step = niceStep(Math.max(...months.map((month) => month.billed)));
  const ticks = Array.from({ length: TICK_COUNT + 1 }, (_, index) => index * step);
  const axisMax = ticks[ticks.length - 1]!;
  const percent = (paise: number) => (paise / axisMax) * 100;
  const latest = months[months.length - 1];

  return (
    <div className="flex flex-col gap-4 px-5 pt-2 pb-5">
      <Legend />

      <div className="flex gap-3">
        {/* Y axis: compact rupee ticks */}
        <div className="relative w-12 shrink-0 text-right text-xs text-muted tabular-nums" style={{ height: PLOT_HEIGHT }} aria-hidden>
          {ticks.map((tick) => (
            <span key={tick} className="absolute right-0 translate-y-1/2" style={{ bottom: `${percent(tick)}%` }}>
              {formatMoneyCompact(tick)}
            </span>
          ))}
        </div>

        <div className="min-w-0 flex-1">
          <div className="relative" style={{ height: PLOT_HEIGHT }}>
            {/* Recessive hairline grid; the zero line is the baseline */}
            {ticks.map((tick) => (
              <div
                key={tick}
                className={cn('absolute inset-x-0 h-px', tick === 0 ? 'bg-border' : 'bg-chart-grid')}
                style={{ bottom: `${percent(tick)}%` }}
                aria-hidden
              />
            ))}

            {isEmpty && (
              <p className="absolute inset-0 flex items-center justify-center text-sm text-muted">
                No invoices in the last 6 months
              </p>
            )}

            <ul className="absolute inset-0 grid grid-cols-6" aria-label="Billed per month">
              {months.map((month, index) => {
                const showTip = active === month.month;
                const label = `${monthLabel(month.month, true)}: ${formatMoney(month.billed)} billed, ${formatMoney(month.paid)} paid, ${formatMoney(month.unpaid)} unpaid, ${month.invoiceCount} invoice${month.invoiceCount === 1 ? '' : 's'}`;
                return (
                  <li key={month.month} className="relative flex justify-center">
                    {/* The whole slot is the hit target, not just the painted bar */}
                    <button
                      type="button"
                      aria-label={label}
                      onPointerEnter={() => setActive(month.month)}
                      onPointerLeave={() => setActive((current) => (current === month.month ? null : current))}
                      onFocus={() => setActive(month.month)}
                      onBlur={() => setActive(null)}
                      className="focus-ring group absolute inset-0 flex items-end justify-center rounded-md"
                    >
                      {month.billed > 0 && (
                        <span
                          className="flex w-6 flex-col gap-0.5 transition-opacity group-hover:opacity-85"
                          style={{ height: `${percent(month.billed)}%` }}
                        >
                          {month.unpaid > 0 && (
                            <span className="w-full rounded-t-[4px] bg-chart-unpaid" style={{ flexGrow: month.unpaid }} />
                          )}
                          {month.paid > 0 && (
                            <span
                              className={cn('w-full bg-chart-paid', month.unpaid === 0 && 'rounded-t-[4px]')}
                              style={{ flexGrow: month.paid }}
                            />
                          )}
                        </span>
                      )}
                    </button>

                    {/* One direct label: the latest month's total, on its cap */}
                    {month === latest && month.billed > 0 && !showTip && (
                      <span
                        className="pointer-events-none absolute left-1/2 -translate-x-1/2 -translate-y-full pb-1 text-xs font-semibold whitespace-nowrap tabular-nums"
                        style={{ bottom: `${percent(month.billed)}%` }}
                        aria-hidden
                      >
                        {formatMoneyCompact(month.billed)}
                      </span>
                    )}

                    {showTip && <Tooltip month={month} side={index < months.length / 2 ? 'right' : 'left'} />}
                  </li>
                );
              })}
            </ul>
          </div>

          <div className="mt-2 grid grid-cols-6 text-center text-xs text-muted" aria-hidden>
            {months.map((month) => (
              <span key={month.month}>{monthLabel(month.month)}</span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * Values lead, labels follow; each series keyed by a short line in its colour.
 * Sits beside the column (towards the middle of the chart), so it never covers the bar or the header.
 */
function Tooltip({ month, side }: { month: MonthlyTotals; side: 'left' | 'right' }) {
  return (
    <div
      role="presentation"
      className={cn(
        'pointer-events-none absolute top-2 z-10 w-44 rounded-xl border border-border bg-bg p-3 text-xs shadow-lg shadow-black/10',
        side === 'right' ? 'left-1/2 ml-5' : 'right-1/2 mr-5',
      )}
    >
      <p className="mb-2 font-semibold">{monthLabel(month.month, true)}</p>
      <TipRow colour="bg-chart-paid" value={formatMoney(month.paid)} label="Paid" />
      <TipRow colour="bg-chart-unpaid" value={formatMoney(month.unpaid)} label="Unpaid" />
      <div className="mt-2 border-t border-border pt-2 text-muted">
        <span className="font-semibold text-text tabular-nums">{formatMoney(month.billed)}</span> billed ·{' '}
        {month.invoiceCount} invoice{month.invoiceCount === 1 ? '' : 's'}
      </div>
    </div>
  );
}

function TipRow({ colour, value, label }: { colour: string; value: string; label: string }) {
  return (
    <p className="flex items-center gap-2 py-0.5">
      <span className={cn('h-0.5 w-3 rounded-full', colour)} aria-hidden />
      <span className="font-semibold tabular-nums">{value}</span>
      <span className="text-muted">{label}</span>
    </p>
  );
}

function MonthlyTable({ months }: { months: MonthlyTotals[] }) {
  return (
    <Table>
      <THead>
        <tr>
          <TH>Month</TH>
          <TH className="text-right">Invoices</TH>
          <TH className="text-right">Billed</TH>
          <TH className="text-right">Paid</TH>
          <TH className="text-right">Unpaid</TH>
        </tr>
      </THead>
      <TBody>
        {[...months].reverse().map((month) => (
          <TR key={month.month}>
            <TD className="font-medium whitespace-nowrap">{monthLabel(month.month, true)}</TD>
            <TD className="text-right tabular-nums">{month.invoiceCount}</TD>
            <TD className="text-right font-semibold tabular-nums">{formatMoney(month.billed)}</TD>
            <TD className="text-right tabular-nums">{formatMoney(month.paid)}</TD>
            <TD className="text-right tabular-nums">{formatMoney(month.unpaid)}</TD>
          </TR>
        ))}
      </TBody>
    </Table>
  );
}
