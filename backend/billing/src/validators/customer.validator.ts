import { z } from 'zod';
import { paginationQuerySchema, searchQuerySchema } from './common.validator';

/** Makes a field optional and treats an empty form input ("" or spaces) as "not set". */
function optionalField<T extends z.ZodType>(schema: T) {
  return z.preprocess(
    (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
    schema.optional(),
  );
}

const text = (max: number) => z.string().trim().max(max, `Must be at most ${max} characters`);

/** 2-digit state code + PAN (5 letters, 4 digits, 1 letter) + entity + "Z" + checksum. */
const GSTIN_PATTERN = /^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;

export const addressSchema = z
  .object({
    line1: optionalField(text(120)),
    line2: optionalField(text(120)),
    city: optionalField(text(60)),
    state: optionalField(text(60)),
    postalCode: optionalField(
      z
        .string()
        .trim()
        .regex(/^[A-Za-z0-9 -]{3,10}$/, 'Enter a valid postal code'),
    ),
    country: optionalField(text(60)),
  })
  // A form with every address field left blank means "no address".
  .transform((address) => (Object.values(address).some(Boolean) ? address : undefined));

export const customerSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Name must be at least 2 characters')
    .max(100, 'Name must be at most 100 characters'),
  email: z.string().trim().toLowerCase().email('Enter a valid email address'),
  phone: optionalField(
    z
      .string()
      .trim()
      .regex(/^\+?[\d\s-]{7,20}$/, 'Enter a valid phone number'),
  ),
  companyName: optionalField(text(120)),
  gstin: optionalField(
    z
      .string()
      .trim()
      .toUpperCase()
      .regex(GSTIN_PATTERN, 'Enter a valid 15-character GSTIN'),
  ),
  address: addressSchema.optional(),
  notes: optionalField(text(500)),
});

/** What the service receives (after validation + transforms). */
export type CustomerInput = z.output<typeof customerSchema>;

/** `?q=&page=&limit=`: searched and paginated by the server. */
export const customerListQuerySchema = paginationQuerySchema.extend({
  q: searchQuerySchema,
});
export type CustomerListQuery = z.output<typeof customerListQuerySchema>;
