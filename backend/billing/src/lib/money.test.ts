import { describe, expect, it } from 'vitest';
import { calculateInvoiceTotals, formatMoney, paiseToInputValue, parseMoney } from './money';

describe('parseMoney', () => {
  it.each([
    ['0', 0],
    ['10', 1000],
    ['10.5', 1050],
    ['10.50', 1050],
    ['0.1', 10],
    ['0.01', 1],
    ['  125.99 ', 12599],
    [19.99, 1999],
  ])('parses %j to %d paise', (input, expected) => {
    expect(parseMoney(input)).toBe(expected);
  });

  it.each(['', 'abc', '-1', '1.234', '1.', '.5', '1e3', '1,000'])('rejects %j', (input) => {
    expect(parseMoney(input)).toBeNull();
  });
});

describe('calculateInvoiceTotals', () => {
  it('avoids floating point errors (0.1 + 0.2)', () => {
    const { subtotal, total } = calculateInvoiceTotals([
      { quantity: 1, unitPrice: parseMoney('0.1')! },
      { quantity: 1, unitPrice: parseMoney('0.2')! },
    ]);
    expect(subtotal).toBe(30);
    expect(total).toBe(30);
    expect(formatMoney(total)).toBe('₹0.30');
  });

  it('calculates line totals and invoice total', () => {
    const result = calculateInvoiceTotals([
      { quantity: 3, unitPrice: 1999 },
      { quantity: 2, unitPrice: 50000 },
    ]);
    expect(result.items.map((item) => item.lineTotal)).toEqual([5997, 100000]);
    expect(result.total).toBe(105997);
  });

  it('handles an empty list', () => {
    expect(calculateInvoiceTotals([]).total).toBe(0);
  });
});

describe('paiseToInputValue', () => {
  it('formats paise for form inputs', () => {
    expect(paiseToInputValue(12550)).toBe('125.50');
    expect(paiseToInputValue(5)).toBe('0.05');
  });
});
