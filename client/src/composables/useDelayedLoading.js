import { onUnmounted, readonly, ref, watch } from 'vue';

export const DEFAULT_LOADING_DELAY_MS = 180;

export function createDelayedLoading(isLoadingSource, delayMs = DEFAULT_LOADING_DELAY_MS) {
  const showLoading = ref(false);
  let delayTimer = null;

  function clearPendingTimer() {
    if (delayTimer !== null) {
      clearTimeout(delayTimer);
      delayTimer = null;
    }
  }

  const stopWatch = watch(
    isLoadingSource,
    (loading) => {
      if (!loading) {
        clearPendingTimer();
        showLoading.value = false;
        return;
      }
      if (delayMs <= 0) {
        clearPendingTimer();
        showLoading.value = true;
        return;
      }
      if (delayTimer === null && !showLoading.value) {
        delayTimer = setTimeout(() => {
          delayTimer = null;
          showLoading.value = true;
        }, delayMs);
      }
    },
    { immediate: true, flush: 'sync' }
  );

  function stop() {
    clearPendingTimer();
    stopWatch();
  }

  return {
    showLoading: readonly(showLoading),
    stop,
  };
}

export function useDelayedLoading(isLoadingSource, delayMs = DEFAULT_LOADING_DELAY_MS) {
  const controller = createDelayedLoading(isLoadingSource, delayMs);
  onUnmounted(controller.stop);
  return controller.showLoading;
}
