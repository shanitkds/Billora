/**
 * Money helpers – a copy of billing's `lib/money.ts` so the UI shows exactly the totals the server computes.
 *
 * All amounts are INTEGER PAISE (1 rupee = 100 paise); we never do float maths on money.
 *   "125.50" -> 12550 paise      12550 -> "₹125.50"
 */

export type Paise = number;

export const MAX_UNIT_PRICE_PAISE: Paise = 1_000_000_000;
export const MAX_QUANTITY = 10_000;

/** Rupee amount with up to 2 decimals, e.g. "10", "10.5", "10.50". */
export const MONEY_PATTERN = /^\d+(\.\d{1,2})?$/;

/** "125.5" -> 12550 by splitting the string (never multiplying a float). `null` when invalid. */
export function parseMoney(input: string | number): Paise | null {
  const text = String(input).trim();
  if (!MONEY_PATTERN.test(text)) return null;

  const [rupees = '0', fraction = ''] = text.split('.');
  const paise = Number(rupees) * 100 + Number(fraction.padEnd(2, '0'));

  return Number.isSafeInteger(paise) ? paise : null;
}

/** 12550 -> "125.50" (for pre-filling form inputs). */
export function paiseToInputValue(paise: Paise): string {
  const rupees = Math.trunc(paise / 100);
  const fraction = String(Math.abs(paise % 100)).padStart(2, '0');
  return `${rupees}.${fraction}`;
}

const inrFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 2,
});

/** 12550 -> "₹125.50" (display only). */
export function formatMoney(paise: Paise): string {
  return inrFormatter.format(paise / 100);
}

const inrCompactFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  notation: 'compact',
  maximumFractionDigits: 1,
});

/** 1250000 -> "₹12.5K", 15000000 -> "₹1.5L" (display only: chart axes and labels). */
export function formatMoneyCompact(paise: Paise): string {
  return inrCompactFormatter.format(paise / 100);
}

export interface LineItemAmounts {
  quantity: number;
  unitPrice: Paise;
}

/** Line totals and invoice total in integer arithmetic (same rules as the server). */
export function calculateInvoiceTotals<T extends LineItemAmounts>(items: T[]) {
  const calculated = items.map((item) => ({ ...item, lineTotal: item.quantity * item.unitPrice }));
  const subtotal = calculated.reduce((sum, item) => sum + item.lineTotal, 0);
  return { items: calculated, subtotal, total: subtotal };
}

/**
 * Live preview of one form row: invalid input counts as 0 so the totals panel never shows NaN.
 */
export function previewLineTotal(quantity: unknown, unitPrice: unknown): Paise {
  const qty = Number(quantity);
  const price = parseMoney(String(unitPrice ?? ''));
  if (!Number.isInteger(qty) || qty < 1 || price === null) return 0;
  return qty * price;
}
