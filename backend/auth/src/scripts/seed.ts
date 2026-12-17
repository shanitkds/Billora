import { connectDb, disconnectDb, logger } from '../config';
import { seedDemoUser } from '../seed';

/**
 * `npm run seed`: creates the demo user, then exits.
 * Always seeds (ignores SEED_DEMO); safe to run again, an existing user is skipped.
 */
async function main(): Promise<void> {
  await connectDb();
  try {
    await seedDemoUser();
  } finally {
    await disconnectDb();
  }
}

main().catch((err: unknown) => {
  logger.fatal({ err }, 'Seed failed');
  process.exit(1);
});
