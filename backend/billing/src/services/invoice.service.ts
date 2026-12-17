import { INVOICE_STATUS, type InvoiceStatus } from '../lib/constants';
import { ERROR_CODES } from '../constants/errorCodes';
import { calculateInvoiceTotals } from '../lib/money';
import type { PaginationMeta } from '../lib/types';
import { httpErrors } from '../utils/ApiError';
import { nextSequence } from '../models/counter.model';
import { InvoiceModel, type InvoiceDocument } from '../models/invoice.model';
import { NotificationModel } from '../models/notification.model';
import { enqueueInvoiceCreated } from '../queue/notification.producer';
import { pageToSkip, paginationMeta } from '../utils/pagination';
import type { InvoiceInput, InvoiceListQuery } from '../validators/invoice.validator';
import { containsRegex } from '../utils/regex';
import { getCustomer, toCustomerSnapshot } from './customer.service';

async function nextInvoiceNumber(userId: string): Promise<string> {
  const seq = await nextSequence(`invoice:${userId}`);
  return `INV-${String(seq).padStart(4, '0')}`;
}

/**
 * Turns validated input into invoice fields. Totals are ALWAYS calculated
 * here on the server (integer paise) – never trusted from the client.
 */
async function buildInvoiceFields(userId: string, input: InvoiceInput) {
  const customer = await getCustomer(userId, input.customerId);
  const { items, subtotal, total } = calculateInvoiceTotals(input.items);

  return {
    customerId: customer._id,
    customer: toCustomerSnapshot(customer),
    items,
    subtotal,
    total,
    dueDate: input.dueDate ? new Date(input.dueDate) : undefined,
    notes: input.notes,
  };
}

/**
 * Saves the invoice, then hands the notification to the background worker
 * (Redis + BullMQ). `notificationQueued` is false when Redis was unavailable:
 * the invoice is saved either way.
 */
export async function createInvoice(
  userId: string,
  input: InvoiceInput,
): Promise<{ invoice: InvoiceDocument; notificationQueued: boolean }> {
  const fields = await buildInvoiceFields(userId, input);
  const invoice = await InvoiceModel.create({
    ...fields,
    userId,
    number: await nextInvoiceNumber(userId),
    status: INVOICE_STATUS.UNPAID,
  });

  const notificationQueued = await enqueueInvoiceCreated({
    invoiceId: invoice.id as string,
    userId,
    invoiceNumber: invoice.number,
    customerName: fields.customer.name,
    total: invoice.total,
  });

  return { invoice, notificationQueued };
}

export async function listInvoices(
  userId: string,
  { page, limit, status, q, customerId }: InvoiceListQuery,
): Promise<{ items: InvoiceDocument[]; meta: PaginationMeta }> {
  const filter: Record<string, unknown> = { userId };
  if (status) filter.status = status;
  if (customerId) filter.customerId = customerId;
  if (q) {
    const regex = containsRegex(q);
    filter.$or = [{ number: regex }, { 'customer.name': regex }, { 'customer.email': regex }];
  }

  const [items, total] = await Promise.all([
    InvoiceModel.find(filter)
      .sort({ createdAt: -1 })
      .skip(pageToSkip(page, limit))
      .limit(limit),
    InvoiceModel.countDocuments(filter),
  ]);

  return { items, meta: paginationMeta(page, limit, total) };
}

export async function getInvoice(userId: string, id: string): Promise<InvoiceDocument> {
  const invoice = await InvoiceModel.findOne({ _id: id, userId });
  if (!invoice) throw httpErrors.notFound('Invoice');
  return invoice;
}

function assertUnpaid(invoice: InvoiceDocument, action: string): void {
  if (invoice.status === INVOICE_STATUS.PAID) {
    throw httpErrors.conflict(
      `Invoice ${invoice.number} is already paid and cannot be ${action}`,
      ERROR_CODES.INVOICE_LOCKED,
    );
  }
}

export async function updateInvoice(
  userId: string,
  id: string,
  input: InvoiceInput,
): Promise<InvoiceDocument> {
  const invoice = await getInvoice(userId, id);
  assertUnpaid(invoice, 'edited');

  invoice.set(await buildInvoiceFields(userId, input));
  await invoice.save();
  return invoice;
}

export async function markInvoicePaid(userId: string, id: string): Promise<InvoiceDocument> {
  const invoice = await getInvoice(userId, id);
  assertUnpaid(invoice, 'paid again');

  invoice.status = INVOICE_STATUS.PAID;
  invoice.paidAt = new Date();
  await invoice.save();
  return invoice;
}

/**
 * Sets the status either way. PAID stamps `paidAt`; UNPAID clears it, which unlocks editing.
 * Asking for the status the invoice already has changes nothing (so `paidAt` is kept).
 */
export async function setInvoiceStatus(
  userId: string,
  id: string,
  status: InvoiceStatus,
): Promise<InvoiceDocument> {
  const invoice = await getInvoice(userId, id);
  if (invoice.status === status) return invoice;

  invoice.status = status;
  invoice.paidAt = status === INVOICE_STATUS.PAID ? new Date() : undefined;
  await invoice.save();
  return invoice;
}

/** Deletes one invoice (any status) and the notifications that point to it. */
export async function deleteInvoice(userId: string, id: string): Promise<void> {
  const invoice = await getInvoice(userId, id);
  await NotificationModel.deleteMany({ userId, invoiceId: invoice.id as string });
  await invoice.deleteOne();
}
