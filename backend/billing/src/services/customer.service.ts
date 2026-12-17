import { INVOICE_STATUS } from '../lib/constants';
import type { CustomerInput } from '../validators/customer.validator';
import { httpErrors } from '../utils/ApiError';
import { CustomerModel, type CustomerDocument } from '../models/customer.model';
import { InvoiceModel } from '../models/invoice.model';
import { NotificationModel } from '../models/notification.model';
import type { PaginationMeta } from '../lib/types';
import { pageToSkip, paginationMeta } from '../utils/pagination';
import { containsRegex } from '../utils/regex';
import type { CustomerListQuery } from '../validators/customer.validator';
import { EMPTY_TOTALS, startOfToday, totalsGroupStage, type InvoiceTotals } from './invoiceStats';

/**
 * The customer details copied onto an invoice ("Bill to"). An invoice is a
 * historical record, so it keeps this copy instead of reading the customer later.
 */
export function toCustomerSnapshot(customer: CustomerDocument) {
  return {
    name: customer.name,
    email: customer.email,
    phone: customer.phone ?? undefined,
    companyName: customer.companyName ?? undefined,
    gstin: customer.gstin ?? undefined,
    address: customer.address ?? undefined,
  };
}

/** One page of the user's customers, A–Z; `q` searches name, email and company. */
export async function listCustomers(
  userId: string,
  { q, page, limit }: CustomerListQuery,
): Promise<{ items: CustomerDocument[]; meta: PaginationMeta }> {
  const filter = q
    ? {
        userId,
        $or: [{ name: containsRegex(q) }, { email: containsRegex(q) }, { companyName: containsRegex(q) }],
      }
    : { userId };

  const [items, total] = await Promise.all([
    // _id breaks ties between equal names, so pages never overlap or skip a customer.
    CustomerModel.find(filter).sort({ name: 1, _id: 1 }).skip(pageToSkip(page, limit)).limit(limit),
    CustomerModel.countDocuments(filter),
  ]);

  return { items, meta: paginationMeta(page, limit, total) };
}

/** Invoice counts and paise totals (incl. overdue) for one customer, in one `$group`. */
export async function getCustomerSummary(userId: string, id: string): Promise<InvoiceTotals> {
  const customer = await getCustomer(userId, id);
  const [totals] = await InvoiceModel.aggregate<InvoiceTotals>([
    { $match: { userId, customerId: customer._id } },
    totalsGroupStage(startOfToday()),
    { $project: { _id: 0 } },
  ]);
  return totals ?? EMPTY_TOTALS;
}

/** Every query is scoped by userId → another user's customer simply "does not exist". */
export async function getCustomer(userId: string, id: string): Promise<CustomerDocument> {
  const customer = await CustomerModel.findOne({ _id: id, userId });
  if (!customer) throw httpErrors.notFound('Customer');
  return customer;
}

export async function getCustomerWithInvoices(userId: string, id: string) {
  const customer = await getCustomer(userId, id);
  const invoices = await InvoiceModel.find({ userId, customerId: customer._id })
    .sort({ createdAt: -1 })
    .limit(50);
  return { customer, invoices };
}

export function createCustomer(userId: string, input: CustomerInput): Promise<CustomerDocument> {
  return CustomerModel.create({ ...input, userId });
}

export async function updateCustomer(
  userId: string,
  id: string,
  input: CustomerInput,
): Promise<CustomerDocument> {
  const customer = await getCustomer(userId, id);
  // PUT replaces the whole record: a field left out (or blank) is cleared.
  customer.set({
    name: input.name,
    email: input.email,
    phone: input.phone,
    companyName: input.companyName,
    gstin: input.gstin,
    address: input.address,
    notes: input.notes,
  });
  await customer.save();

  // Keep UNPAID invoices in sync; PAID invoices keep their historical copy.
  await InvoiceModel.updateMany(
    { userId, customerId: customer._id, status: INVOICE_STATUS.UNPAID },
    { $set: { customer: toCustomerSnapshot(customer) } },
  );

  return customer;
}

/**
 * Deletes a customer together with all of their invoices and those invoices' notifications.
 * Children go first: if anything fails half-way, the customer still exists and the delete can be retried.
 */
export async function deleteCustomer(
  userId: string,
  id: string,
): Promise<{ invoicesDeleted: number }> {
  const customer = await getCustomer(userId, id);

  const invoiceIds = (
    await InvoiceModel.find({ userId, customerId: customer._id }).select('_id').lean()
  ).map((invoice) => String(invoice._id));

  if (invoiceIds.length > 0) {
    await NotificationModel.deleteMany({ userId, invoiceId: { $in: invoiceIds } });
  }
  const { deletedCount } = await InvoiceModel.deleteMany({ userId, customerId: customer._id });
  await customer.deleteOne();

  return { invoicesDeleted: deletedCount };
}
