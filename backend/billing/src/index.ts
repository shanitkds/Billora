import { exitOnStartupError, onShutdown } from './lib/lifecycle';
import { createApp } from './app';
import { connectDb, disconnectDb, env, logger } from './config';
import { closeQueue } from './queue/notification.producer';
import { seedDemoData } from './seed';

async function main(): Promise<void> {
  await connectDb();
  if (env.SEED_DEMO) await seedDemoData();

  const server = createApp().listen(env.BILLING_PORT, () => {
    logger.info(`Billing service listening on :${env.BILLING_PORT}`);
  });

  onShutdown(logger, async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await closeQueue();
    await disconnectDb();
  });
}

main().catch(exitOnStartupError(logger));
