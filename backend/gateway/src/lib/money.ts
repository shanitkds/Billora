/**
 * Money helpers.
 *
 * All amounts are stored and calculated as INTEGER PAISE (1 rupee = 100 paise),
 * so we never do floating-point arithmetic on money.
 *   "125.50"  -> 12550 paise
 *   12550     -> "₹125.50"
 */

export type Paise = number;

/** Highest unit price we accept: ₹1,00,00,000 (keeps every total a safe integer). */
export const MAX_UNIT_PRICE_PAISE: Paise = 1_000_000_000;
export const MAX_QUANTITY = 10_000;

/** Rupee amount with up to 2 decimals, e.g. "10", "10.5", "10.50". */
const MONEY_PATTERN = /^\d+(\.\d{1,2})?$/;

/**
 * Converts a user-entered amount ("125.5") into integer paise (12550)
 * by parsing the string parts – never by multiplying a float.
 * Returns `null` for anything that is not a valid non-negative amount.
 */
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

export interface LineItemAmounts {
  quantity: number;
  unitPrice: Paise;
}

export interface CalculatedLineItem extends LineItemAmounts {
  lineTotal: Paise;
}

export interface InvoiceTotals<T extends LineItemAmounts> {
  items: (T & { lineTotal: Paise })[];
  subtotal: Paise;
  total: Paise;
}

/**
 * Calculates line totals and invoice totals using integer arithmetic only.
 * Used by the billing service (source of truth) and by the UI (live preview).
 */
export function calculateInvoiceTotals<T extends LineItemAmounts>(items: T[]): InvoiceTotals<T> {
  const calculated = items.map((item) => ({
    ...item,
    lineTotal: item.quantity * item.unitPrice,
  }));
  const subtotal = calculated.reduce((sum, item) => sum + item.lineTotal, 0);

  if (!Number.isSafeInteger(subtotal)) {
    throw new RangeError('Invoice total is too large');
  }

  // No tax/discount in scope – total equals subtotal, kept separate for clarity.
  return { items: calculated, subtotal, total: subtotal };
}
