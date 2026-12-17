import { connectDb, disconnectDb, logger } from '../config';
import { seedDemoData } from '../seed';

/**
 * `npm run seed`: creates sample customers and invoices for the demo user, then exits.
 * Always seeds (ignores SEED_DEMO); safe to run again, existing data is skipped.
 * Does not touch the queue, so Redis does not need to be running.
 */
async function main(): Promise<void> {
  await connectDb();
  try {
    await seedDemoData();
  } finally {
    await disconnectDb();
  }
}

main().catch((err: unknown) => {
  logger.fatal({ err }, 'Seed failed');
  process.exit(1);
});
