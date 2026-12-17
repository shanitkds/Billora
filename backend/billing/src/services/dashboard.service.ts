import { APP_TIMEZONE, INVOICE_STATUS } from '../lib/constants';
import { InvoiceModel, type InvoiceDocument } from '../models/invoice.model';
import {
  EMPTY_TOTALS,
  lastMonthKeys,
  startOfToday,
  totalsGroupStage,
  type InvoiceTotals,
} from './invoiceStats';

const TREND_MONTHS = 6;
const TOP_CUSTOMERS = 5;
const RECENT_INVOICES = 5;

/** One month of the trend. `billed = paid + unpaid` (by the invoice's current status). */
export interface MonthlyTotals {
  month: string; // "YYYY-MM"
  invoiceCount: number;
  billed: number;
  paid: number;
  unpaid: number;
}

export interface TopCustomer {
  customerId: string;
  name: string;
  invoiceCount: number;
  totalBilled: number;
  unpaidAmount: number;
}

export type Dashboard = InvoiceTotals & {
  monthly: MonthlyTotals[];
  topCustomers: TopCustomer[];
  recentInvoices: InvoiceDocument[];
};

interface FacetResult {
  totals: InvoiceTotals[];
  monthly: MonthlyTotals[];
  topCustomers: TopCustomer[];
}

const isPaid = { $eq: ['$status', INVOICE_STATUS.PAID] };

/**
 * Every dashboard number comes from ONE aggregation (`$facet`) over the user's invoices:
 * totals (incl. overdue), the last 6 months and the top customers. The 5 newest invoices are
 * a plain query next to it, so they come back as normal documents (with `id`).
 */
export async function getDashboard(userId: string, now = new Date()): Promise<Dashboard> {
  const months = lastMonthKeys(TREND_MONTHS, now);
  // A day of slack covers any time-zone offset; the exact month comes from $dateToString below.
  const trendFrom = new Date(`${months[0]}-01T00:00:00.000Z`);
  trendFrom.setUTCDate(trendFrom.getUTCDate() - 1);

  const [[facets], recentInvoices] = await Promise.all([
    InvoiceModel.aggregate<FacetResult>([
      { $match: { userId } },
      {
        $facet: {
          totals: [totalsGroupStage(startOfToday(now)), { $project: { _id: 0 } }],
          monthly: [
            { $match: { createdAt: { $gte: trendFrom } } },
            {
              $group: {
                _id: { $dateToString: { format: '%Y-%m', date: '$createdAt', timezone: APP_TIMEZONE } },
                invoiceCount: { $sum: 1 },
                billed: { $sum: '$total' },
                paid: { $sum: { $cond: [isPaid, '$total', 0] } },
                unpaid: { $sum: { $cond: [isPaid, 0, '$total'] } },
              },
            },
            { $project: { _id: 0, month: '$_id', invoiceCount: 1, billed: 1, paid: 1, unpaid: 1 } },
          ],
          topCustomers: [
            { $sort: { createdAt: -1 } }, // so $first is the name on their latest invoice
            {
              $group: {
                _id: '$customerId',
                name: { $first: '$customer.name' },
                invoiceCount: { $sum: 1 },
                totalBilled: { $sum: '$total' },
                unpaidAmount: { $sum: { $cond: [isPaid, 0, '$total'] } },
              },
            },
            { $sort: { totalBilled: -1, _id: 1 } },
            { $limit: TOP_CUSTOMERS },
            {
              $project: {
                _id: 0,
                customerId: { $toString: '$_id' },
                name: 1,
                invoiceCount: 1,
                totalBilled: 1,
                unpaidAmount: 1,
              },
            },
          ],
        },
      },
    ]),
    InvoiceModel.find({ userId }).sort({ createdAt: -1 }).limit(RECENT_INVOICES),
  ]);

  // Always exactly 6 months, oldest first; months without invoices are zeros.
  const byMonth = new Map((facets?.monthly ?? []).map((row) => [row.month, row]));
  const monthly = months.map(
    (month) => byMonth.get(month) ?? { month, invoiceCount: 0, billed: 0, paid: 0, unpaid: 0 },
  );

  return {
    ...(facets?.totals[0] ?? EMPTY_TOTALS),
    monthly,
    topCustomers: facets?.topCustomers ?? [],
    recentInvoices,
  };
}
