import { z } from 'zod';
import { MAX_QUANTITY, MAX_UNIT_PRICE_PAISE, parseMoney } from '../../../lib/money';
import type { Invoice, InvoiceInput } from '../../../services/types';
import { paiseToInputValue } from '../../../lib/money';
import { toDateInputValue } from '../../../lib/format';

/**
 * Invoice form rules – the same limits the billing service enforces, checked here first for fast feedback.
 * Prices stay strings ("125.50"); the server turns them into paise and recomputes all totals.
 */
export const lineItemSchema = z.object({
  description: z.string().trim().min(1, 'Description is required').max(200, 'At most 200 characters'),
  quantity: z
    .string()
    .trim()
    .min(1, 'Required')
    .regex(/^\d+$/, 'Whole number')
    .refine((value) => Number(value) >= 1, 'At least 1')
    .refine((value) => Number(value) <= MAX_QUANTITY, `At most ${MAX_QUANTITY.toLocaleString('en-IN')}`),
  unitPrice: z
    .string()
    .trim()
    .min(1, 'Required')
    .refine((value) => parseMoney(value) !== null, 'Max 2 decimals')
    .refine((value) => (parseMoney(value) ?? 0) <= MAX_UNIT_PRICE_PAISE, 'Too large'),
});

export const invoiceFormSchema = z.object({
  customerId: z.string().min(1, 'Select a customer'),
  items: z.array(lineItemSchema).min(1, 'Add at least one line item').max(100, 'At most 100 line items'),
  dueDate: z.string().optional(),
  notes: z.string().trim().max(500, 'At most 500 characters').optional(),
});

export type InvoiceFormValues = z.infer<typeof invoiceFormSchema>;
export type LineItemValues = InvoiceFormValues['items'][number];

export const EMPTY_LINE: LineItemValues = { description: '', quantity: '1', unitPrice: '' };

export function invoiceToFormValues(invoice: Invoice): InvoiceFormValues {
  return {
    customerId: invoice.customerId,
    items: invoice.items.map((item) => ({
      description: item.description,
      quantity: String(item.quantity),
      unitPrice: paiseToInputValue(item.unitPrice),
    })),
    dueDate: toDateInputValue(invoice.dueDate),
    notes: invoice.notes ?? '',
  };
}

export function formValuesToInput(values: InvoiceFormValues): InvoiceInput {
  return {
    customerId: values.customerId,
    items: values.items.map((item) => ({
      description: item.description.trim(),
      quantity: Number(item.quantity),
      unitPrice: item.unitPrice.trim(),
    })),
    dueDate: values.dueDate || undefined,
    notes: values.notes?.trim() || undefined,
  };
}
