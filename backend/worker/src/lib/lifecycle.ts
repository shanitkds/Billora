import type { Logger } from './logger';

interface ShutdownOptions {
  /** Force exit after this long, even if cleanup has not finished. Default 10 s. */
  timeoutMs?: number;
}

/**
 * Runs `cleanup` once on SIGINT/SIGTERM (Ctrl+C, `docker stop`) so the worker,
 * queues and DB connections close cleanly. A crash (unhandled rejection or
 * uncaught exception) is logged as fatal and goes through the same cleanup,
 * then exits with code 1. A second signal while shutting down is ignored.
 */
export function onShutdown(
  logger: Logger,
  cleanup: () => Promise<void>,
  { timeoutMs = 10_000 }: ShutdownOptions = {},
): void {
  let shuttingDown = false;

  const shutdown = async (reason: string, exitCode: number) => {
    if (shuttingDown) return;
    shuttingDown = true;
    logger.info({ reason }, 'Shutting down...');

    const timer = setTimeout(() => {
      logger.error({ timeoutMs }, 'Shutdown timed out, forcing exit');
      process.exit(1);
    }, timeoutMs);
    timer.unref();

    try {
      await cleanup();
      logger.info('Shutdown complete');
      process.exit(exitCode);
    } catch (err) {
      logger.error({ err }, 'Error during shutdown');
      process.exit(1);
    }
  };

  process.on('SIGINT', () => void shutdown('SIGINT', 0));
  process.on('SIGTERM', () => void shutdown('SIGTERM', 0));
  process.on('unhandledRejection', (err) => {
    logger.fatal({ err }, 'Unhandled promise rejection');
    void shutdown('unhandledRejection', 1);
  });
  process.on('uncaughtException', (err) => {
    logger.fatal({ err }, 'Uncaught exception');
    void shutdown('uncaughtException', 1);
  });
}

/** Logs a fatal startup error and exits (used in each service's `main().catch`). */
export function exitOnStartupError(logger: Logger) {
  return (err: unknown) => {
    logger.fatal({ err }, 'Failed to start');
    process.exit(1);
  };
}
