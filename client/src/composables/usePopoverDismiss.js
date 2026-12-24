import { nextTick, onScopeDispose, watch } from 'vue';

export function usePopoverDismiss({ isOpen, containerRef, triggerRef, onClose }) {
  let listening = false;

  function onDocumentPointerDown(event) {
    if (containerRef?.value && !containerRef.value.contains(event.target)) {
      onClose?.();
    }
  }

  function onDocumentFocusIn(event) {
    if (containerRef?.value && !containerRef.value.contains(event.target)) {
      onClose?.();
    }
  }

  function onDocumentKeydown(event) {
    if (event.key !== 'Escape') {
      return;
    }
    if (globalThis.document?.querySelector?.('[role="dialog"]')) {
      return;
    }
    event.stopImmediatePropagation?.();
    event.stopPropagation();
    onClose?.();
    nextTick(() => {
      triggerRef?.value?.focus?.();
    });
  }

  function detachListeners() {
    if (!listening) {
      return;
    }
    globalThis.document?.removeEventListener?.('pointerdown', onDocumentPointerDown);
    globalThis.document?.removeEventListener?.('focusin', onDocumentFocusIn);
    globalThis.document?.removeEventListener?.('keydown', onDocumentKeydown);
    listening = false;
  }

  function syncListeners(open) {
    if (open && !listening) {
      globalThis.document?.addEventListener?.('pointerdown', onDocumentPointerDown);
      globalThis.document?.addEventListener?.('focusin', onDocumentFocusIn);
      globalThis.document?.addEventListener?.('keydown', onDocumentKeydown);
      listening = true;
    } else if (!open) {
      detachListeners();
    }
  }

  watch(isOpen, syncListeners, { immediate: true });
  onScopeDispose(detachListeners);
}
