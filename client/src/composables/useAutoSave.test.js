import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  clearNoteDraft,
  createAutoSave,
  readAutoSaveEnabled,
  readNoteDraft,
  writeAutoSaveEnabled,
  writeNoteDraft,
} from './useAutoSave.js';

function createDeferred() {
  let resolve;
  let reject;
  const promise = new Promise((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

function createMemoryStorage(initial = {}) {
  const store = new Map(Object.entries(initial));
  return {
    getItem(key) {
      return store.has(key) ? store.get(key) : null;
    },
    setItem(key, value) {
      store.set(key, String(value));
    },
    removeItem(key) {
      store.delete(key);
    },
  };
}

describe('note draft storage helpers', () => {
  it('writes, reads, validates, and clears drafts safely', () => {
    const storage = createMemoryStorage();
    expect(readNoteDraft(storage)).toBeNull();

    const draft = { title: 'Meeting', content: 'Notes', category: 'Work', tags: ['sync'] };
    writeNoteDraft(draft, storage);
    expect(readNoteDraft(storage)).toEqual(draft);

    clearNoteDraft(storage);
    expect(readNoteDraft(storage)).toBeNull();

    const corruptStorage = createMemoryStorage({ sudu_note_draft: '{invalid-json' });
    expect(readNoteDraft(corruptStorage)).toBeNull();
  });

  it('persists autosave enabled preference with true default', () => {
    const storage = createMemoryStorage();
    expect(readAutoSaveEnabled(storage)).toBe(true);

    writeAutoSaveEnabled(false, storage);
    expect(readAutoSaveEnabled(storage)).toBe(false);

    writeAutoSaveEnabled(true, storage);
    expect(readAutoSaveEnabled(storage)).toBe(true);
  });
});

describe('createAutoSave', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('debounces saves, handles out-of-order schedules, and saves immediately on flush', async () => {
    const slowSave = createDeferred();
    const fastSave = createDeferred();
    const onSave = vi
      .fn()
      .mockReturnValueOnce(slowSave.promise)
      .mockReturnValueOnce(fastSave.promise);
    const autoSave = createAutoSave({ delayMs: 1200, onSave });

    expect(autoSave.status.value).toBe('idle');

    autoSave.schedule({ title: 'First' });
    expect(autoSave.status.value).toBe('unsaved');
    vi.advanceTimersByTime(1199);
    expect(onSave).not.toHaveBeenCalled();

    vi.advanceTimersByTime(1);
    expect(onSave).toHaveBeenCalledWith({ title: 'First' });
    expect(autoSave.status.value).toBe('saving');

    autoSave.schedule({ title: 'Second' });
    expect(autoSave.status.value).toBe('unsaved');

    slowSave.resolve({ id: 'n1', title: 'First' });
    await Promise.resolve();
    expect(autoSave.status.value).toBe('unsaved');

    const flushPromise = autoSave.flush({ title: 'Second Final' });
    expect(autoSave.status.value).toBe('saving');
    expect(onSave).toHaveBeenCalledWith({ title: 'Second Final' });

    fastSave.resolve({ id: 'n1', title: 'Second Final' });
    await flushPromise;
    expect(autoSave.status.value).toBe('saved');

    vi.advanceTimersByTime(2000);
    expect(onSave).toHaveBeenCalledTimes(2);
    autoSave.stop();
  });

  it('captures errors cleanly and cancels pending timers on stop', async () => {
    const onSave = vi.fn().mockRejectedValueOnce(new Error('Network offline'));
    const autoSave = createAutoSave({ delayMs: 1000, onSave });

    autoSave.schedule({ title: 'Offline edit' });
    vi.advanceTimersByTime(1000);
    await Promise.resolve();
    await Promise.resolve();

    expect(autoSave.status.value).toBe('error');
    expect(autoSave.errorMessage.value).toBe('Network offline');

    autoSave.schedule({ title: 'Cancelled' });
    autoSave.stop();
    vi.advanceTimersByTime(2000);
    expect(onSave).toHaveBeenCalledTimes(1);
  });

  it('serializes overlapping scheduled saves when an earlier save is still in flight', async () => {
    const firstSave = createDeferred();
    const secondSave = createDeferred();
    const onSave = vi
      .fn()
      .mockReturnValueOnce(firstSave.promise)
      .mockReturnValueOnce(secondSave.promise);
    const autoSave = createAutoSave({ delayMs: 700, onSave });

    autoSave.schedule({ title: 'Create Draft' });
    vi.advanceTimersByTime(700);
    expect(onSave).toHaveBeenCalledTimes(1);
    expect(onSave).toHaveBeenLastCalledWith({ title: 'Create Draft' });

    // Edit again and let debounce fire while the first save is still in flight.
    autoSave.schedule({ title: 'Second Edit' });
    vi.advanceTimersByTime(700);
    expect(onSave).toHaveBeenCalledTimes(1);

    // Supersede queued payload before first save settles.
    autoSave.schedule({ title: 'Third Edit' });
    vi.advanceTimersByTime(700);
    expect(onSave).toHaveBeenCalledTimes(1);

    firstSave.resolve({ id: 'n1', title: 'Create Draft' });
    await Promise.resolve();
    await Promise.resolve();

    expect(onSave).toHaveBeenCalledTimes(2);
    expect(onSave).toHaveBeenLastCalledWith({ title: 'Third Edit' });
    expect(autoSave.status.value).toBe('saving');

    secondSave.resolve({ id: 'n1', title: 'Third Edit' });
    await Promise.resolve();
    await Promise.resolve();
    expect(autoSave.status.value).toBe('saved');
    autoSave.stop();
  });

  it('cancels queued drain and ignores stale completion after reset or stop', async () => {
    const slowSave = createDeferred();
    const onSave = vi.fn().mockReturnValueOnce(slowSave.promise);
    const autoSave = createAutoSave({ delayMs: 700, onSave });

    autoSave.schedule({ title: 'Stale Note' });
    vi.advanceTimersByTime(700);
    autoSave.schedule({ title: 'Stale Followup' });
    vi.advanceTimersByTime(700);

    autoSave.reset();
    expect(autoSave.status.value).toBe('idle');

    slowSave.resolve({ id: 'n1', title: 'Stale Note' });
    await autoSave.waitForIdle();
    await Promise.resolve();

    expect(onSave).toHaveBeenCalledTimes(1);
    expect(autoSave.status.value).toBe('idle');
  });
});
