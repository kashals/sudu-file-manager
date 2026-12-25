import { getCurrentScope, onScopeDispose, readonly, ref } from 'vue';
import { checkHealth } from '../services/api.js';

const TRANSIENT_WAKE_PATTERN =
  /timed out|unable to connect|bad gateway|service unavailable|gateway timeout|\b(?:502|503|504)\b/i;

export function isTransientWakeMessage(message) {
  return typeof message === 'string' && TRANSIENT_WAKE_PATTERN.test(message);
}

export function createBackendWakeup({
  probe = checkHealth,
  onReady,
  intervalMs = 4000,
  maxAttempts = 16,
} = {}) {
  const isWaking = ref(false);
  let timerId = null;
  let activeRunId = 0;

  function clearTimer() {
    if (timerId !== null) {
      clearTimeout(timerId);
      timerId = null;
    }
  }

  function stop() {
    activeRunId += 1;
    clearTimer();
    isWaking.value = false;
  }

  function scheduleAttempt(runId, attemptCount) {
    timerId = setTimeout(async () => {
      timerId = null;
      if (runId !== activeRunId) {
        return;
      }
      const nextAttempt = attemptCount + 1;
      try {
        await probe();
        if (runId !== activeRunId) {
          return;
        }
        isWaking.value = false;
        clearTimer();
        await onReady?.();
      } catch {
        if (runId !== activeRunId) {
          return;
        }
        if (nextAttempt >= maxAttempts) {
          isWaking.value = false;
          clearTimer();
          return;
        }
        scheduleAttempt(runId, nextAttempt);
      }
    }, intervalMs);
  }

  function start() {
    if (isWaking.value) {
      return;
    }
    activeRunId += 1;
    isWaking.value = true;
    scheduleAttempt(activeRunId, 0);
  }

  return {
    isWaking: readonly(isWaking),
    start,
    stop,
  };
}

export function useBackendWakeup(options) {
  const controller = createBackendWakeup(options);
  if (getCurrentScope()) {
    onScopeDispose(controller.stop);
  }
  return controller;
}
