import { describe, expect, it } from 'vitest';
import { dateKeyIn, lastMonthKeys, startOfToday } from './invoiceStats';

describe('dateKeyIn (Asia/Kolkata, UTC+05:30)', () => {
  it('uses the business calendar date, not the UTC one', () => {
    // 20:00 UTC on 31 Dec is already 1 Jan 01:30 in India.
    expect(dateKeyIn(new Date('2026-12-31T20:00:00Z'))).toBe('2027-01-01');
    expect(dateKeyIn(new Date('2026-12-31T18:00:00Z'))).toBe('2026-12-31');
  });
});

describe('startOfToday', () => {
  it('is UTC midnight of the business date (how due dates are stored)', () => {
    expect(startOfToday(new Date('2026-12-17T10:00:00Z')).toISOString()).toBe('2026-12-17T00:00:00.000Z');
    expect(startOfToday(new Date('2026-12-31T20:00:00Z')).toISOString()).toBe('2027-01-01T00:00:00.000Z');
  });
});

describe('lastMonthKeys', () => {
  it('returns the last N months oldest first, ending with the current one', () => {
    expect(lastMonthKeys(6, new Date('2026-12-17T10:00:00Z'))).toEqual([
      '2026-07',
      '2026-08',
      '2026-09',
      '2026-10',
      '2026-11',
      '2026-12',
    ]);
  });

  it('crosses the year boundary', () => {
    expect(lastMonthKeys(3, new Date('2027-02-10T10:00:00Z'))).toEqual(['2026-12', '2027-01', '2027-02']);
  });
});
