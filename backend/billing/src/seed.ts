import { DEMO_USER_ID, INVOICE_STATUS } from './lib/constants';
import { calculateInvoiceTotals } from './lib/money';
import { logger } from './config';
import { nextSequence } from './models/counter.model';
import { CustomerModel } from './models/customer.model';
import { InvoiceModel } from './models/invoice.model';
import { toCustomerSnapshot } from './services/customer.service';

const SAMPLE_CUSTOMERS = [
  {
    name: 'Acme Traders',
    email: 'accounts@acmetraders.in',
    phone: '+91 98450 12345',
    companyName: 'Acme Traders Pvt Ltd',
    gstin: '29ABCDE1234F1Z5',
    address: {
      line1: '42, 2nd Cross, Indiranagar',
      city: 'Bengaluru',
      state: 'Karnataka',
      postalCode: '560038',
      country: 'India',
    },
  },
  { name: 'Bluewave Studios', email: 'hello@bluewave.studio' },
  {
    name: 'Nila Organics',
    email: 'billing@nilaorganics.com',
    phone: '+91 94470 55555',
    address: { city: 'Kochi', state: 'Kerala', postalCode: '682001', country: 'India' },
    notes: 'Prefers invoices by email at month end.',
  },
];

/**
 * Adds sample customers and invoices for the demo account (once), so the
 * dashboard is not empty on first login.
 * Called on startup when SEED_DEMO=true, and by `npm run seed` (scripts/seed.ts).
 */
export async function seedDemoData(): Promise<void> {
  const userId = DEMO_USER_ID;
  if (await CustomerModel.exists({ userId })) {
    logger.info('Demo data already exists, skipped');
    return;
  }

  const customers = await CustomerModel.insertMany(
    SAMPLE_CUSTOMERS.map((customer) => ({ ...customer, userId })),
  );

  const sampleInvoices = [
    {
      customer: customers[0]!,
      status: INVOICE_STATUS.PAID,
      items: [
        { description: 'Website design', quantity: 1, unitPrice: 2500000 },
        { description: 'Hosting (12 months)', quantity: 12, unitPrice: 49900 },
      ],
    },
    {
      customer: customers[1]!,
      status: INVOICE_STATUS.UNPAID,
      items: [{ description: 'Logo & brand kit', quantity: 1, unitPrice: 1200000 }],
    },
  ];

  for (const sample of sampleInvoices) {
    const { items, subtotal, total } = calculateInvoiceTotals(sample.items);
    const seq = await nextSequence(`invoice:${userId}`);
    await InvoiceModel.create({
      userId,
      number: `INV-${String(seq).padStart(4, '0')}`,
      customerId: sample.customer._id,
      customer: toCustomerSnapshot(sample.customer),
      items,
      subtotal,
      total,
      status: sample.status,
      paidAt: sample.status === INVOICE_STATUS.PAID ? new Date() : undefined,
    });
  }

  logger.info('Demo customers and invoices created');
}
