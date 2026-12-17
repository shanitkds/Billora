import { baseSchemaOptions } from '../lib/mongo';
import mongoose, { Schema, type HydratedDocumentFromSchema, type InferSchemaType } from 'mongoose';

const userSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    // `select: false` → the hash is never returned unless explicitly requested.
    passwordHash: { type: String, required: true, select: false },
  },
  baseSchemaOptions,
);

export type User = InferSchemaType<typeof userSchema>;
export type UserDocument = HydratedDocumentFromSchema<typeof userSchema>;

export const UserModel = mongoose.model('User', userSchema);
