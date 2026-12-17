import type { Logger } from './logger';

/**
 * Runs `cleanup` once on SIGINT/SIGTERM (Ctrl+C, `docker stop`) so servers,
 * queues and DB connections close cleanly. Forces exit after 10 seconds.
 */
export function onShutdown(logger: Logger, cleanup: () => Promise<void>): void {
  let shuttingDown = false;

  const shutdown = async (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    logger.info({ signal }, 'Shutting down...');

    const timer = setTimeout(() => {
      logger.error('Shutdown timed out, forcing exit');
      process.exit(1);
    }, 10_000);
    timer.unref();

    try {
      await cleanup();
      logger.info('Shutdown complete');
      process.exit(0);
    } catch (err) {
      logger.error({ err }, 'Error during shutdown');
      process.exit(1);
    }
  };

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
}

/** Logs a fatal startup error and exits (used in each service's `main().catch`). */
export function exitOnStartupError(logger: Logger) {
  return (err: unknown) => {
    logger.fatal({ err }, 'Failed to start');
    process.exit(1);
  };
}
