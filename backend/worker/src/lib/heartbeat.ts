import { writeFile } from 'node:fs/promises';
import type { Logger } from './logger';

/** Written while the worker is healthy; the Docker HEALTHCHECK checks that it is recent. */
export const HEARTBEAT_FILE = '/tmp/billora-worker-heartbeat';

interface HeartbeatOptions {
  /** True only while the worker can really process jobs (may check Redis, so it can be async). */
  isHealthy: () => boolean | Promise<boolean>;
  file?: string;
  intervalMs?: number;
  logger?: Logger;
}

/**
 * The worker has no HTTP port, so it proves it is alive by touching a file.
 * The file is only written while `isHealthy()` is true: a blocked event loop, a closed
 * worker, a lost or unresponsive Redis connection, or a throwing check stop the heartbeat,
 * and the healthcheck fails. Beats never overlap: a slow check skips the next tick.
 * Returns `stop()` for graceful shutdown.
 */
export function startHeartbeat({
  isHealthy,
  file = HEARTBEAT_FILE,
  intervalMs = 10_000,
  logger,
}: HeartbeatOptions): { stop: () => void; beat: () => Promise<void> } {
  // The check in progress, if any: a slow one (e.g. a Redis PING) makes later ticks skip.
  let checking: Promise<boolean> | undefined;

  const beat = async () => {
    if (checking) return;
    // A throwing check counts as an unhealthy worker.
    checking = Promise.resolve()
      .then(isHealthy)
      .catch(() => false);
    let healthy: boolean;
    try {
      healthy = await checking;
    } finally {
      checking = undefined;
    }
    if (!healthy) return;
    try {
      await writeFile(file, new Date().toISOString());
    } catch (err) {
      logger?.warn({ err: (err as Error).message, file }, 'Could not write heartbeat');
    }
  };

  void beat();
  const timer = setInterval(() => void beat(), intervalMs);
  timer.unref(); // never keeps the process alive on its own

  return { stop: () => clearInterval(timer), beat };
}
