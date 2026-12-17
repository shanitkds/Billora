import { z } from 'zod';
import { INVOICE_STATUS } from '../lib/constants';
import { MAX_QUANTITY, MAX_UNIT_PRICE_PAISE, parseMoney } from '../lib/money';
import { objectIdSchema, paginationQuerySchema, searchQuerySchema } from './common.validator';

/** Accepts "125.50" (or 125.5) and outputs integer paise (12550). */
export const moneySchema = z.union([z.string(), z.number()]).transform((value, ctx) => {
  const paise = parseMoney(value);
  if (paise === null) {
    ctx.addIssue({ code: 'custom', message: 'Enter a valid amount (max 2 decimals)' });
    return z.NEVER;
  }
  if (paise > MAX_UNIT_PRICE_PAISE) {
    ctx.addIssue({ code: 'custom', message: 'Amount is too large' });
    return z.NEVER;
  }
  return paise;
});

export const invoiceItemSchema = z.object({
  description: z
    .string()
    .trim()
    .min(1, 'Description is required')
    .max(200, 'Description must be at most 200 characters'),
  quantity: z.coerce
    .number({ error: 'Quantity must be a number' })
    .int('Quantity must be a whole number')
    .min(1, 'Quantity must be at least 1')
    .max(MAX_QUANTITY, `Quantity must be at most ${MAX_QUANTITY}`),
  unitPrice: moneySchema,
});

export const invoiceSchema = z.object({
  customerId: objectIdSchema.or(z.literal('')).refine(Boolean, 'Select a customer'),
  items: z
    .array(invoiceItemSchema)
    .min(1, 'Add at least one line item')
    .max(100, 'An invoice can have at most 100 line items'),
  dueDate: z
    .string()
    .trim()
    .optional()
    .transform((value) => (value ? value : undefined))
    .refine((value) => value === undefined || !Number.isNaN(Date.parse(value)), 'Invalid date'),
  notes: z
    .string()
    .trim()
    .max(500, 'Notes must be at most 500 characters')
    .optional()
    .transform((value) => (value ? value : undefined)),
});

export type InvoiceInput = z.output<typeof invoiceSchema>;

export const invoiceStatusSchema = z.enum([INVOICE_STATUS.UNPAID, INVOICE_STATUS.PAID]);

/** Body of `PATCH /invoices/:id/status`. */
export const invoiceStatusBodySchema = z.object({
  status: z.enum([INVOICE_STATUS.UNPAID, INVOICE_STATUS.PAID], { error: 'Status must be PAID or UNPAID' }),
});
export type InvoiceStatusBody = z.output<typeof invoiceStatusBodySchema>;

export const invoiceListQuerySchema = paginationQuerySchema.extend({
  status: invoiceStatusSchema.optional(),
  q: searchQuerySchema,
  /** Only this customer's invoices (the customer page). */
  customerId: objectIdSchema.optional(),
});
export type InvoiceListQuery = z.output<typeof invoiceListQuerySchema>;
