import { writeFile } from 'node:fs/promises';
import type { Logger } from './logger';

/** Written while the worker is healthy; the Docker HEALTHCHECK checks that it is recent. */
export const HEARTBEAT_FILE = '/tmp/billora-worker-heartbeat';

interface HeartbeatOptions {
  /** True only while the worker can really process jobs. */
  isHealthy: () => boolean;
  file?: string;
  intervalMs?: number;
  logger?: Logger;
}

/**
 * The worker has no HTTP port, so it proves it is alive by touching a file.
 * The file is only written while `isHealthy()` is true: a stuck process, a closed
 * worker or a lost Redis connection stop the heartbeat, and the healthcheck fails.
 * Returns `stop()` for graceful shutdown.
 */
export function startHeartbeat({
  isHealthy,
  file = HEARTBEAT_FILE,
  intervalMs = 10_000,
  logger,
}: HeartbeatOptions): { stop: () => void; beat: () => Promise<void> } {
  const beat = async () => {
    if (!isHealthy()) return;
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
