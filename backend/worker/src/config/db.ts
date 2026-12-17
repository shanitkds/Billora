import { connectMongo, disconnectMongo } from '../lib/mongo';
import { env, logger } from './env';

export function connectDb(): Promise<void> {
  return connectMongo(env.MONGO_URI, env.BILLING_DB_NAME, logger);
}

export const disconnectDb = disconnectMongo;
