import mongoose, { type SchemaOptions } from 'mongoose';
import type { Logger } from './logger';

/**
 * Common schema options: createdAt/updatedAt, and JSON output with `id`
 * instead of `_id` and without `__v` – so API responses stay clean.
 */
export const baseSchemaOptions = {
  timestamps: true,
  toJSON: {
    virtuals: true,
    versionKey: false,
    transform: (_doc: unknown, ret: Record<string, unknown>) => {
      delete ret._id;
      return ret;
    },
  },
} satisfies SchemaOptions;

export async function connectMongo(uri: string, dbName: string, logger: Logger): Promise<void> {
  mongoose.set('strictQuery', true);

  mongoose.connection.on('disconnected', () => logger.warn('MongoDB disconnected'));
  mongoose.connection.on('reconnected', () => logger.info('MongoDB reconnected'));

  await mongoose.connect(uri, { dbName, serverSelectionTimeoutMS: 10_000 });
  logger.info({ dbName }, 'MongoDB connected');
}

export async function disconnectMongo(): Promise<void> {
  await mongoose.disconnect();
}

/** "up" while the MongoDB connection is open (reported by /health, never the URI). */
export function mongoStatus(): 'up' | 'down' {
  return mongoose.connection.readyState === mongoose.ConnectionStates.connected ? 'up' : 'down';
}
