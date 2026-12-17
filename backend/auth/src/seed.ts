import { DEMO_USER_ID } from './lib/constants';
import { env, logger } from './config';
import { UserModel } from './models/user.model';
import { hashPassword } from './utils/hash';

/**
 * Creates the demo account once (safe to run on every start).
 * Uses the fixed DEMO_USER_ID so the billing seed can attach sample data to it.
 * Called on startup when SEED_DEMO=true, and by `npm run seed` (scripts/seed.ts).
 */
export async function seedDemoUser(): Promise<void> {
  const exists = await UserModel.exists({ email: env.DEMO_EMAIL });
  if (exists) {
    logger.info({ email: env.DEMO_EMAIL }, 'Demo user already exists, skipped');
    return;
  }

  await UserModel.create({
    _id: DEMO_USER_ID,
    name: 'Demo User',
    email: env.DEMO_EMAIL,
    passwordHash: await hashPassword(env.DEMO_PASSWORD),
  });
  logger.info({ email: env.DEMO_EMAIL }, 'Demo user created');
}
