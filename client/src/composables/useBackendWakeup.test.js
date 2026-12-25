import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createBackendWakeup, isTransientWakeMessage } from './useBackendWakeup.js';

describe('isTransientWakeMessage', () => {
  it('matches cold-start timeout, offline, and gateway errors only', () => {
    expect(isTransientWakeMessage('Request timed out. Server did not respond.')).toBe(true);
    expect(isTransientWakeMessage('Unable to connect to backend service.')).toBe(true);
    expect(isTransientWakeMessage('Request failed with status code 502')).toBe(true);
    expect(isTransientWakeMessage('Request failed with status code 503')).toBe(true);
    expect(isTransientWakeMessage('504 Gateway Timeout')).toBe(true);
    expect(isTransientWakeMessage('Folder name already exists')).toBe(false);
    expect(isTransientWakeMessage(null)).toBe(false);
  });
});

describe('createBackendWakeup', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('retries failed health probes until ready and invokes onReady once', async () => {
    const probe = vi
      .fn()
      .mockRejectedValueOnce(new Error('503'))
      .mockRejectedValueOnce(new Error('timeout'))
      .mockResolvedValueOnce({ status: 'ok' });
    const onReady = vi.fn().mockResolvedValue(undefined);
    const wakeup = createBackendWakeup({ probe, onReady, intervalMs: 4000, maxAttempts: 5 });

    wakeup.start();
    wakeup.start();
    expect(wakeup.isWaking.value).toBe(true);

    await vi.advanceTimersByTimeAsync(4000);
    expect(probe).toHaveBeenCalledTimes(1);
    expect(wakeup.isWaking.value).toBe(true);

    await vi.advanceTimersByTimeAsync(4000);
    expect(probe).toHaveBeenCalledTimes(2);
    expect(wakeup.isWaking.value).toBe(true);

    await vi.advanceTimersByTimeAsync(4000);
    expect(probe).toHaveBeenCalledTimes(3);
    expect(wakeup.isWaking.value).toBe(false);
    expect(onReady).toHaveBeenCalledTimes(1);

    await vi.advanceTimersByTimeAsync(12000);
    expect(probe).toHaveBeenCalledTimes(3);
  });

  it('stops waking after maxAttempts when server remains unreachable', async () => {
    const probe = vi.fn().mockRejectedValue(new Error('offline'));
    const onReady = vi.fn();
    const wakeup = createBackendWakeup({ probe, onReady, intervalMs: 1000, maxAttempts: 3 });

    wakeup.start();
    await vi.advanceTimersByTimeAsync(3000);
    expect(probe).toHaveBeenCalledTimes(3);
    expect(wakeup.isWaking.value).toBe(false);
    expect(onReady).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(5000);
    expect(probe).toHaveBeenCalledTimes(3);
  });

  it('cancels pending probes when stop is called', async () => {
    const probe = vi.fn().mockResolvedValue({ status: 'ok' });
    const onReady = vi.fn();
    const wakeup = createBackendWakeup({ probe, onReady, intervalMs: 4000, maxAttempts: 4 });

    wakeup.start();
    expect(wakeup.isWaking.value).toBe(true);
    wakeup.stop();
    expect(wakeup.isWaking.value).toBe(false);

    await vi.advanceTimersByTimeAsync(12000);
    expect(probe).not.toHaveBeenCalled();
    expect(onReady).not.toHaveBeenCalled();
  });
});
