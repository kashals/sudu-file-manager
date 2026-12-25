import { onScopeDispose, readonly, ref } from 'vue';

export const NOTE_DRAFT_STORAGE_KEY = 'sudu_note_draft';
export const AUTOSAVE_ENABLED_STORAGE_KEY = 'sudu_autosave_enabled';
export const DEFAULT_AUTOSAVE_DELAY_MS = 700;

function resolveStorage(explicitStorage) {
  if (explicitStorage !== undefined) {
    return explicitStorage;
  }
  return typeof window !== 'undefined' ? window.localStorage : null;
}

export function readAutoSaveEnabled(storage = resolveStorage()) {
  if (!storage) {
    return true;
  }
  try {
    return storage.getItem(AUTOSAVE_ENABLED_STORAGE_KEY) !== 'false';
  } catch {
    return true;
  }
}

export function writeAutoSaveEnabled(enabled, storage = resolveStorage()) {
  if (!storage) {
    return;
  }
  try {
    storage.setItem(AUTOSAVE_ENABLED_STORAGE_KEY, enabled ? 'true' : 'false');
  } catch {
    // ignore storage access errors
  }
}

export function readNoteDraft(storage = resolveStorage()) {
  if (!storage) {
    return null;
  }
  try {
    const raw = storage.getItem(NOTE_DRAFT_STORAGE_KEY);
    if (!raw) {
      return null;
    }
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
}

export function writeNoteDraft(draft, storage = resolveStorage()) {
  if (!storage || !draft || typeof draft !== 'object') {
    return;
  }
  try {
    storage.setItem(NOTE_DRAFT_STORAGE_KEY, JSON.stringify(draft));
  } catch {
    // ignore storage quota errors
  }
}

export function clearNoteDraft(storage = resolveStorage()) {
  if (!storage) {
    return;
  }
  try {
    storage.removeItem(NOTE_DRAFT_STORAGE_KEY);
  } catch {
    // ignore storage access errors
  }
}

export function createAutoSave({ delayMs = DEFAULT_AUTOSAVE_DELAY_MS, onSave } = {}) {
  const status = ref('idle');
  const errorMessage = ref(null);
  let timerId = null;
  let generation = 0;
  let inFlightPromise = null;
  let hasQueuedPayload = false;
  let queuedPayload = null;

  function clearPendingTimer() {
    if (timerId !== null) {
      clearTimeout(timerId);
      timerId = null;
    }
  }

  function clearQueuedSave() {
    hasQueuedPayload = false;
    queuedPayload = null;
  }

  function runSave(payload) {
    const runGeneration = generation;
    status.value = 'saving';
    errorMessage.value = null;

    const task = (async () => {
      try {
        const saved = await onSave(payload);
        if (runGeneration === generation && !hasQueuedPayload && timerId === null) {
          status.value = 'saved';
        }
        return saved;
      } catch (err) {
        if (runGeneration === generation && !hasQueuedPayload && timerId === null) {
          status.value = 'error';
          errorMessage.value = err?.message || 'Unable to save note.';
        }
        throw err;
      } finally {
        if (inFlightPromise === task) {
          inFlightPromise = null;
        }
        if (runGeneration === generation && hasQueuedPayload && timerId === null && !inFlightPromise) {
          const nextPayload = queuedPayload;
          clearQueuedSave();
          runSave(nextPayload).catch(() => {});
        }
      }
    })();

    inFlightPromise = task;
    return task;
  }

  function schedule(payload) {
    clearPendingTimer();
    queuedPayload = payload;
    hasQueuedPayload = true;
    status.value = 'unsaved';
    errorMessage.value = null;
    timerId = setTimeout(() => {
      timerId = null;
      if (!inFlightPromise && hasQueuedPayload) {
        const nextPayload = queuedPayload;
        clearQueuedSave();
        runSave(nextPayload).catch(() => {});
      }
    }, delayMs);
  }

  async function flush(payload) {
    clearPendingTimer();
    clearQueuedSave();
    const flushGeneration = generation;
    if (!inFlightPromise) {
      return runSave(payload);
    }
    try {
      await inFlightPromise;
    } catch {
      // Explicit flush still saves the latest payload even if a prior background save failed.
    }
    if (flushGeneration !== generation) {
      return null;
    }
    return runSave(payload);
  }

  function waitForIdle() {
    return inFlightPromise ? inFlightPromise.catch(() => undefined) : Promise.resolve();
  }

  function reset() {
    clearPendingTimer();
    clearQueuedSave();
    generation += 1;
    status.value = 'idle';
    errorMessage.value = null;
  }

  function stop() {
    clearPendingTimer();
    clearQueuedSave();
    generation += 1;
  }

  return {
    status: readonly(status),
    errorMessage: readonly(errorMessage),
    schedule,
    flush,
    waitForIdle,
    reset,
    stop,
  };
}

export function useAutoSave(options) {
  const controller = createAutoSave(options);
  onScopeDispose(controller.stop);
  return controller;
}
