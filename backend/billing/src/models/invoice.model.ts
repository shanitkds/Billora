import { INVOICE_STATUS } from '../lib/constants';
import { baseSchemaOptions } from '../lib/mongo';
import { addressSchema } from './customer.model';
import mongoose, { Schema, type HydratedDocumentFromSchema, type InferSchemaType } from 'mongoose';

/** All money fields are integer paise (see lib/money.ts). */
const integer = {
  validator: Number.isSafeInteger,
  message: '{PATH} must be an integer amount in paise',
};

const invoiceItemSchema = new Schema(
  {
    description: { type: String, required: true, trim: true },
    quantity: { type: Number, required: true, min: 1, validate: integer },
    unitPrice: { type: Number, required: true, min: 0, validate: integer },
    lineTotal: { type: Number, required: true, min: 0, validate: integer },
  },
  { _id: false },
);

const invoiceSchema = new Schema(
  {
    userId: { type: String, required: true },
    number: { type: String, required: true },
    customerId: { type: Schema.Types.ObjectId, ref: 'Customer', required: true },
    /** Copy of the customer at invoice time – an invoice is a historical record. */
    customer: {
      name: { type: String, required: true },
      email: { type: String, required: true },
      phone: { type: String },
      companyName: { type: String },
      gstin: { type: String },
      address: { type: addressSchema },
    },
    items: { type: [invoiceItemSchema], required: true },
    subtotal: { type: Number, required: true, min: 0, validate: integer },
    total: { type: Number, required: true, min: 0, validate: integer },
    status: {
      type: String,
      enum: Object.values(INVOICE_STATUS),
      default: INVOICE_STATUS.UNPAID,
    },
    dueDate: { type: Date },
    notes: { type: String, trim: true },
    paidAt: { type: Date },
  },
  baseSchemaOptions,
);

invoiceSchema.index({ userId: 1, number: 1 }, { unique: true });
invoiceSchema.index({ userId: 1, createdAt: -1 });
invoiceSchema.index({ userId: 1, status: 1 });
invoiceSchema.index({ userId: 1, customerId: 1 });

export type Invoice = InferSchemaType<typeof invoiceSchema>;
export type InvoiceDocument = HydratedDocumentFromSchema<typeof invoiceSchema>;

export const InvoiceModel = mongoose.model('Invoice', invoiceSchema);
