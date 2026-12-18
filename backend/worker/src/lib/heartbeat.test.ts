import { mkdtempSync, rmSync, statSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { startHeartbeat } from './heartbeat';

const dir = mkdtempSync(path.join(tmpdir(), 'billora-heartbeat-'));
const file = path.join(dir, 'heartbeat');

afterEach(() => {
  vi.useRealTimers();
  rmSync(file, { force: true });
});

describe('worker heartbeat (Docker healthcheck)', () => {
  it('writes the file at once while the worker is healthy', async () => {
    const heartbeat = startHeartbeat({ isHealthy: () => true, file });
    await vi.waitFor(() => expect(existsSync(file)).toBe(true));
    heartbeat.stop();
    expect(Date.now() - statSync(file).mtimeMs).toBeLessThan(60_000);
  });

  it('writes nothing while the worker is not healthy (closed, or Redis down)', async () => {
    const heartbeat = startHeartbeat({ isHealthy: () => false, file });
    await heartbeat.beat();
    heartbeat.stop();
    expect(existsSync(file)).toBe(false);
  });

  it('keeps beating on an interval and stops after stop()', async () => {
    vi.useFakeTimers();
    let healthy = true;
    const isHealthy = vi.fn(() => healthy);
    const heartbeat = startHeartbeat({ isHealthy, file, intervalMs: 1000 });

    await vi.advanceTimersByTimeAsync(3000);
    expect(isHealthy).toHaveBeenCalledTimes(4); // immediately + 3 intervals

    healthy = false; // e.g. Redis connection lost: the file goes stale -> unhealthy
    heartbeat.stop();
    await vi.advanceTimersByTimeAsync(5000);
    expect(isHealthy).toHaveBeenCalledTimes(4);
  });
});
