import { nextTick, onScopeDispose, watch } from 'vue';

const FOCUSABLE_SELECTOR =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [contenteditable="true"], [tabindex]:not([tabindex="-1"])';

// Ref-counted per document so stacked overlays do not clobber each other
const scrollLockCounts = new WeakMap();
const openDialogStack = [];

export function isTopDialog(dialogToken, stack = openDialogStack) {
  return stack.length > 0 && stack[stack.length - 1] === dialogToken;
}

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

function isElementHidden(element) {
  if (!element || element.hidden) {
    return true;
  }
  if (element.nodeType !== 1 || typeof window === 'undefined' || typeof window.getComputedStyle !== 'function') {
    return false;
  }
  let current = element;
  while (current && current.nodeType === 1) {
    if (current.hidden) {
      return true;
    }
    const styles = window.getComputedStyle(current);
    if (styles.display === 'none' || styles.visibility === 'hidden') {
      return true;
    }
    current = current.parentElement;
  }
  return false;
}

export function getFocusableElements(container) {
  if (!container) {
    return [];
  }
  return Array.from(container.querySelectorAll(FOCUSABLE_SELECTOR)).filter(
    (element) => !element.closest?.('[inert]') && !isElementHidden(element)
  );
}

export function resolveInitialFocusTarget(container) {
  if (!container) {
    return null;
  }
  const marked = container.querySelector('[data-initial-focus]');
  if (marked && !marked.disabled && !marked.closest?.('[inert]') && !isElementHidden(marked)) {
    return marked;
  }
  return getFocusableElements(container)[0] ?? container;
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
  if (!container) {
    return false;
  }
  const focusables = getFocusableElements(container);
  if (focusables.length === 0) {
    event.preventDefault?.();
    container.focus?.();
    return true;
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
  if (!event || event.defaultPrevented) {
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
  onScopeDispose(() => syncLock(false));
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

export function useDialogFocus({ isOpen, containerRef, onClose, canClose }) {
  useBodyScrollLock(isOpen);
  const dialogToken = Symbol('dialog');
  let previousActiveElement = null;
  let opened = false;
  let listening = false;

  function handleDocumentKeydown(event) {
    if (!isTopDialog(dialogToken)) {
      return;
    }
    trapFocusKeydown(event, containerRef?.value, { onClose, canClose });
  }

  function detachKeydownListener() {
    if (listening) {
      globalThis.document?.removeEventListener?.('keydown', handleDocumentKeydown);
      listening = false;
    }
  }

  function pushToDialogStack() {
    const existingIndex = openDialogStack.indexOf(dialogToken);
    if (existingIndex !== -1) {
      openDialogStack.splice(existingIndex, 1);
    }
    openDialogStack.push(dialogToken);
  }

  function removeFromDialogStack() {
    const existingIndex = openDialogStack.indexOf(dialogToken);
    if (existingIndex !== -1) {
      openDialogStack.splice(existingIndex, 1);
    }
  }

  function focusDialogOnOpen() {
    opened = true;
    pushToDialogStack();
    const active = globalThis.document?.activeElement;
    previousActiveElement = active && typeof active.focus === 'function' ? active : null;
    if (!listening) {
      globalThis.document?.addEventListener?.('keydown', handleDocumentKeydown);
      listening = true;
    }
    nextTick(() => {
      if (!opened || !isTopDialog(dialogToken)) {
        return;
      }
      resolveInitialFocusTarget(containerRef?.value)?.focus?.();
    });
  }

  function restoreOnClose() {
    opened = false;
    removeFromDialogStack();
    detachKeydownListener();
    restorePreviousFocus(previousActiveElement);
    previousActiveElement = null;
  }

  watch(isOpen, (open) => (open ? focusDialogOnOpen() : restoreOnClose()), { immediate: true });
  onScopeDispose(restoreOnClose);

  return {
    handleKeydown: handleDocumentKeydown,
  };
}
