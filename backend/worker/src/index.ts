import { startHeartbeat } from './lib/heartbeat';
import { exitOnStartupError, onShutdown } from './lib/lifecycle';
import { connectDb, disconnectDb, env, logger } from './config';
import { createNotificationProcessor } from './processors/notification.processor';
import { createNotificationService } from './services/notification.service';
import { createUserEmitter } from './socket/socket.emitter';
import { createNotificationWorker } from './workers/notification.worker';

/**
 * Background worker: invoice.created job → validate → save notification in
 * MongoDB → emit `notification:new` to the user's room → job completed.
 * This file only wires the pieces together and shuts them down in order.
 */
async function main(): Promise<void> {
  await connectDb();

  const emitter = createUserEmitter(env.REDIS_URL, logger);
  const service = createNotificationService({ emitter: emitter.userEmitter });
  const processor = createNotificationProcessor({ service, logger });
  const notificationWorker = createNotificationWorker(processor);
  // No HTTP port: the Docker healthcheck reads this file (see lib/heartbeat.ts).
  const heartbeat = startHeartbeat({ isHealthy: notificationWorker.isHealthy, logger });

  onShutdown(
    logger,
    async () => {
      heartbeat.stop();
      await notificationWorker.close(); // 1-3. stop new jobs, finish running ones, close queue Redis
      await emitter.close(); // 4. flush + close the emitter's Redis
      await disconnectDb(); // 5. close MongoDB
    },
    { timeoutMs: env.SHUTDOWN_TIMEOUT_MS },
  );
}

main().catch(exitOnStartupError(logger));
