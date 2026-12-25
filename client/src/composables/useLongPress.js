import { onScopeDispose, readonly, ref } from 'vue';

export const DEFAULT_LONG_PRESS_DELAY_MS = 500;
export const DEFAULT_MOVE_TOLERANCE_PX = 10;
const CLICK_SUPPRESS_RESET_MS = 400;

export function createLongPress({
  delayMs = DEFAULT_LONG_PRESS_DELAY_MS,
  moveTolerancePx = DEFAULT_MOVE_TOLERANCE_PX,
  onLongPress,
} = {}) {
  const isPressing = ref(false);
  let holdTimer = null;
  let suppressResetTimer = null;
  let suppressNextClick = false;
  let startX = 0;
  let startY = 0;

  function clearHoldTimer() {
    if (holdTimer !== null) {
      clearTimeout(holdTimer);
      holdTimer = null;
    }
    isPressing.value = false;
  }

  function clearSuppressResetTimer() {
    if (suppressResetTimer !== null) {
      clearTimeout(suppressResetTimer);
      suppressResetTimer = null;
    }
  }

  function cancel() {
    clearHoldTimer();
  }

  function onPointerDown(event) {
    if (!event) {
      return;
    }
    if (event.pointerType === 'mouse' && event.button !== 0) {
      return;
    }
    if (event.target?.closest?.('[data-no-longpress]')) {
      return;
    }
    clearHoldTimer();
    startX = typeof event.clientX === 'number' ? event.clientX : 0;
    startY = typeof event.clientY === 'number' ? event.clientY : 0;
    isPressing.value = true;
    holdTimer = setTimeout(() => {
      holdTimer = null;
      isPressing.value = false;
      suppressNextClick = true;
      clearSuppressResetTimer();
      suppressResetTimer = setTimeout(() => {
        suppressResetTimer = null;
        suppressNextClick = false;
      }, CLICK_SUPPRESS_RESET_MS);
      globalThis.navigator?.vibrate?.(12);
      onLongPress?.(event);
    }, delayMs);
  }

  function onPointerMove(event) {
    if (holdTimer === null || !event) {
      return;
    }
    if (typeof event.clientX !== 'number' || typeof event.clientY !== 'number') {
      return;
    }
    const distance = Math.hypot(event.clientX - startX, event.clientY - startY);
    if (distance > moveTolerancePx) {
      clearHoldTimer();
    }
  }

  function onPointerUp() {
    clearHoldTimer();
  }

  function onPointerCancel() {
    clearHoldTimer();
  }

  function onClickCapture(event) {
    if (!suppressNextClick) {
      return;
    }
    suppressNextClick = false;
    clearSuppressResetTimer();
    event?.preventDefault?.();
    event?.stopPropagation?.();
  }

  function dispose() {
    clearHoldTimer();
    clearSuppressResetTimer();
    suppressNextClick = false;
  }

  return {
    isPressing: readonly(isPressing),
    onPointerDown,
    onPointerMove,
    onPointerUp,
    onPointerCancel,
    onClickCapture,
    cancel,
    dispose,
  };
}

export function useLongPress(options) {
  const controller = createLongPress(options);
  onScopeDispose(controller.dispose);
  return controller;
}
