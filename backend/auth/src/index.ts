import { exitOnStartupError, onShutdown } from './lib/lifecycle';
import { createApp } from './app';
import { connectDb, disconnectDb, env, logger } from './config';
import { seedDemoUser } from './seed';

async function main(): Promise<void> {
  await connectDb();
  if (env.SEED_DEMO) await seedDemoUser();

  const server = createApp().listen(env.AUTH_PORT, () => {
    logger.info(`Auth service listening on :${env.AUTH_PORT}`);
  });

  onShutdown(logger, async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await disconnectDb();
  });
}

main().catch(exitOnStartupError(logger));
