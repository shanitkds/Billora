import { z } from 'zod';
import type { Customer, CustomerInput } from '../../../services/types';

/** Same rules as billing's customer validator; optional fields may be left empty. */
const optional = (schema: z.ZodString) => z.union([z.literal(''), schema]).optional();

const GSTIN_PATTERN = /^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;

export const customerFormSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(100, 'At most 100 characters'),
  email: z.string().trim().min(1, 'Email is required').email('Enter a valid email address'),
  phone: optional(z.string().trim().regex(/^\+?[\d\s-]{7,20}$/, 'Enter a valid phone number')),
  companyName: optional(z.string().trim().max(120, 'At most 120 characters')),
  gstin: optional(
    z.string().trim().toUpperCase().regex(GSTIN_PATTERN, 'Enter a valid 15-character GSTIN'),
  ),
  address: z.object({
    line1: optional(z.string().trim().max(120)),
    line2: optional(z.string().trim().max(120)),
    city: optional(z.string().trim().max(60)),
    state: optional(z.string().trim().max(60)),
    postalCode: optional(z.string().trim().regex(/^[A-Za-z0-9 -]{3,10}$/, 'Enter a valid postal code')),
    country: optional(z.string().trim().max(60)),
  }),
  notes: optional(z.string().trim().max(500, 'At most 500 characters')),
});

export type CustomerFormInput = z.input<typeof customerFormSchema>;
export type CustomerFormValues = z.output<typeof customerFormSchema>;

export function emptyCustomerForm(name = ''): CustomerFormInput {
  return {
    name,
    email: '',
    phone: '',
    companyName: '',
    gstin: '',
    address: { line1: '', line2: '', city: '', state: '', postalCode: '', country: '' },
    notes: '',
  };
}

export function customerToFormValues(customer: Customer): CustomerFormInput {
  const address = customer.address ?? {};
  return {
    name: customer.name,
    email: customer.email,
    phone: customer.phone ?? '',
    companyName: customer.companyName ?? '',
    gstin: customer.gstin ?? '',
    address: {
      line1: address.line1 ?? '',
      line2: address.line2 ?? '',
      city: address.city ?? '',
      state: address.state ?? '',
      postalCode: address.postalCode ?? '',
      country: address.country ?? '',
    },
    notes: customer.notes ?? '',
  };
}

/** Empty strings are sent as-is: the server stores "" as "not set" (so a field can also be cleared). */
export function formValuesToCustomerInput(values: CustomerFormValues): CustomerInput {
  return { ...values, address: { ...values.address } };
}
