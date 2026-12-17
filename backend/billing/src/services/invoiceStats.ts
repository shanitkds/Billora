import { APP_TIMEZONE, INVOICE_STATUS } from '../lib/constants';

/**
 * Aggregation pieces shared by the dashboard and the customer summary,
 * so "paid", "unpaid" and "overdue" mean exactly the same thing everywhere.
 * All amounts are integer paise.
 */

export interface InvoiceTotals {
  invoiceCount: number;
  paidCount: number;
  unpaidCount: number;
  totalBilled: number;
  paidAmount: number;
  unpaidAmount: number;
  overdueCount: number;
  overdueAmount: number;
}

export const EMPTY_TOTALS: InvoiceTotals = {
  invoiceCount: 0,
  paidCount: 0,
  unpaidCount: 0,
  totalBilled: 0,
  paidAmount: 0,
  unpaidAmount: 0,
  overdueCount: 0,
  overdueAmount: 0,
};

/** "YYYY-MM-DD" of a moment, as a calendar date in the business time zone. */
export function dateKeyIn(date: Date, timeZone = APP_TIMEZONE): string {
  // en-CA formats as YYYY-MM-DD.
  return new Intl.DateTimeFormat('en-CA', { timeZone }).format(date);
}

/**
 * Start of "today" for overdue checks. Due dates are stored as UTC midnight of the chosen day
 * ("2026-12-17" → 2026-12-17T00:00Z), so today is compared the same way: UTC midnight of
 * today's date in the business time zone. A due date of today is therefore NOT overdue yet.
 */
export function startOfToday(now = new Date()): Date {
  return new Date(`${dateKeyIn(now)}T00:00:00.000Z`);
}

const isPaid = { $eq: ['$status', INVOICE_STATUS.PAID] };

/** UNPAID with a due date before today. */
function isOverdue(today: Date) {
  return {
    $and: [
      { $ne: ['$status', INVOICE_STATUS.PAID] },
      { $ne: [{ $ifNull: ['$dueDate', null] }, null] },
      { $lt: ['$dueDate', today] },
    ],
  };
}

/** One `$group` stage that produces every field of `InvoiceTotals`. */
export function totalsGroupStage(today: Date) {
  const overdue = isOverdue(today);
  return {
    $group: {
      _id: null,
      invoiceCount: { $sum: 1 },
      paidCount: { $sum: { $cond: [isPaid, 1, 0] } },
      unpaidCount: { $sum: { $cond: [isPaid, 0, 1] } },
      totalBilled: { $sum: '$total' },
      paidAmount: { $sum: { $cond: [isPaid, '$total', 0] } },
      unpaidAmount: { $sum: { $cond: [isPaid, 0, '$total'] } },
      overdueCount: { $sum: { $cond: [overdue, 1, 0] } },
      overdueAmount: { $sum: { $cond: [overdue, '$total', 0] } },
    },
  };
}

/** The last `count` calendar months as "YYYY-MM", oldest first, ending with the current month. */
export function lastMonthKeys(count: number, now = new Date()): string[] {
  const [year, month] = dateKeyIn(now).split('-').map(Number) as [number, number];
  const keys: string[] = [];
  for (let back = count - 1; back >= 0; back -= 1) {
    const index = year * 12 + (month - 1) - back; // months since year 0
    const y = Math.floor(index / 12);
    const m = (index % 12) + 1;
    keys.push(`${y}-${String(m).padStart(2, '0')}`);
  }
  return keys;
}
