import mongoose, { Schema, type HydratedDocumentFromSchema, type InferSchemaType } from 'mongoose';
import { baseSchemaOptions } from '../lib/mongo';

/**
 * Notification – written by the worker, read by the billing service.
 * Both connect to the billing database, so billing and the worker each keep an identical copy of this model.
 */
const notificationSchema = new Schema(
  {
    userId: { type: String, required: true },
    type: { type: String, required: true },
    title: { type: String, required: true },
    message: { type: String, required: true },
    invoiceId: { type: String },
    read: { type: Boolean, default: false },
    /** Unique per event (e.g. "invoice-created-<id>") → retries can't create duplicates. */
    dedupeKey: { type: String, required: true, unique: true },
    /** Set after the Socket.IO event is emitted → retries don't re-emit. */
    deliveredAt: { type: Date },
  },
  baseSchemaOptions,
);

notificationSchema.index({ userId: 1, createdAt: -1 });

export type Notification = InferSchemaType<typeof notificationSchema>;
export type NotificationDocument = HydratedDocumentFromSchema<typeof notificationSchema>;

export const NotificationModel = mongoose.model('Notification', notificationSchema);
