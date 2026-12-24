import { nextTick, onUnmounted, watch } from 'vue';

const FOCUSABLE_SELECTOR =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

// Ref-counted per document so stacked overlays do not clobber each other
const scrollLockCounts = new WeakMap();

export function acquireScrollLock(doc = globalThis.document) {
  if (!doc?.body) {
    return;
  }
  const count = scrollLockCounts.get(doc) || 0;
  scrollLockCounts.set(doc, count + 1);
  if (count === 0) {
    doc.body.style.overflow = 'hidden';
  }
}

export function releaseScrollLock(doc = globalThis.document) {
  if (!doc?.body) {
    return;
  }
  const count = scrollLockCounts.get(doc) || 0;
  if (count === 0) {
    return;
  }
  if (count === 1) {
    scrollLockCounts.delete(doc);
    doc.body.style.overflow = '';
    return;
  }
  scrollLockCounts.set(doc, count - 1);
}

export function getFocusableElements(container) {
  return container ? Array.from(container.querySelectorAll(FOCUSABLE_SELECTOR)) : [];
}

function resolveWrappedTarget(focusables, current, shiftKey) {
  const first = focusables[0];
  const last = focusables[focusables.length - 1];
  if (!focusables.includes(current)) {
    return shiftKey ? last : first;
  }
  if (shiftKey && current === first) {
    return last;
  }
  if (!shiftKey && current === last) {
    return first;
  }
  return null;
}

function wrapTabFocus(event, container, activeElement) {
  const focusables = getFocusableElements(container);
  if (focusables.length === 0) {
    return false;
  }
  const current = activeElement ?? globalThis.document?.activeElement;
  const target = resolveWrappedTarget(focusables, current, event.shiftKey);
  if (!target) {
    return false;
  }
  event.preventDefault?.();
  target.focus();
  return true;
}

export function trapFocusKeydown(event, container, options = {}) {
  if (!event) {
    return false;
  }
  if (event.key === 'Escape') {
    event.stopPropagation?.();
    if (!options.canClose || options.canClose()) {
      options.onClose?.();
    }
    return true;
  }
  if (event.key !== 'Tab') {
    return false;
  }
  return wrapTabFocus(event, container, options.activeElement);
}

export function useBodyScrollLock(isLockedSource) {
  let held = false;

  function syncLock(locked) {
    if (locked && !held) {
      held = true;
      acquireScrollLock();
    } else if (!locked && held) {
      held = false;
      releaseScrollLock();
    }
  }

  watch(isLockedSource, syncLock, { immediate: true });
  onUnmounted(() => syncLock(false));
}

function restorePreviousFocus(previousElement) {
  if (
    previousElement
    && previousElement.isConnected !== false
    && typeof previousElement.focus === 'function'
  ) {
    previousElement.focus();
  }
}

export function useDialogFocus({ isOpen, containerRef, initialFocusRef, onClose, canClose }) {
  useBodyScrollLock(isOpen);
  let previousActiveElement = null;
  let opened = false;

  function focusDialogOnOpen() {
    opened = true;
    const active = globalThis.document?.activeElement;
    previousActiveElement = active && typeof active.focus === 'function' ? active : null;
    nextTick(() => {
      if (!opened) {
        return;
      }
      const target = initialFocusRef?.value ?? getFocusableElements(containerRef?.value)[0];
      target?.focus?.();
    });
  }

  function restoreOnClose() {
    opened = false;
    restorePreviousFocus(previousActiveElement);
    previousActiveElement = null;
  }

  watch(isOpen, (open) => (open ? focusDialogOnOpen() : restoreOnClose()), { immediate: true });
  onUnmounted(restoreOnClose);

  return {
    handleKeydown: (event) => trapFocusKeydown(event, containerRef?.value, { onClose, canClose }),
  };
}
