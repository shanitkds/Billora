import { baseSchemaOptions } from '../lib/mongo';
import mongoose, { Schema, type HydratedDocumentFromSchema, type InferSchemaType } from 'mongoose';

/** Postal address. Also reused in the invoice's customer snapshot. */
export const addressSchema = new Schema(
  {
    line1: { type: String, trim: true },
    line2: { type: String, trim: true },
    city: { type: String, trim: true },
    state: { type: String, trim: true },
    postalCode: { type: String, trim: true },
    country: { type: String, trim: true },
  },
  { _id: false },
);

const customerSchema = new Schema(
  {
    /** Owner – id of the user in the auth service (external reference, stored as string). */
    userId: { type: String, required: true },
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, lowercase: true, trim: true },
    phone: { type: String, trim: true },
    /** Business name shown on invoices, if the customer is a company. */
    companyName: { type: String, trim: true },
    /** Indian GST registration number (15 characters, upper-case). */
    gstin: { type: String, trim: true, uppercase: true },
    address: { type: addressSchema },
    /** Internal remarks – never printed on invoices. */
    notes: { type: String, trim: true },
  },
  baseSchemaOptions,
);

// A user cannot add two customers with the same email.
customerSchema.index({ userId: 1, email: 1 }, { unique: true });
customerSchema.index({ userId: 1, name: 1 });

export type Customer = InferSchemaType<typeof customerSchema>;
export type CustomerDocument = HydratedDocumentFromSchema<typeof customerSchema>;

export const CustomerModel = mongoose.model('Customer', customerSchema);
