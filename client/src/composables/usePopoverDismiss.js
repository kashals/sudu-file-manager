import { nextTick, onScopeDispose, watch } from 'vue';

function isBlockedByHigherDialog(doc, containerEl) {
  const dialogs = doc?.querySelectorAll
    ? Array.from(doc.querySelectorAll('[role="dialog"]'))
    : doc?.querySelector?.('[role="dialog"]')
      ? [{}]
      : [];
  if (dialogs.length === 0) {
    return false;
  }
  const hostDialog = containerEl?.closest?.('[role="dialog"]') || null;
  if (!hostDialog) {
    return true;
  }
  return dialogs[dialogs.length - 1] !== hostDialog;
}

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
    if (isBlockedByHigherDialog(globalThis.document, containerRef?.value)) {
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
    globalThis.document?.removeEventListener?.('keydown', onDocumentKeydown, true);
    listening = false;
  }

  function syncListeners(open) {
    if (open && !listening) {
      globalThis.document?.addEventListener?.('pointerdown', onDocumentPointerDown);
      globalThis.document?.addEventListener?.('focusin', onDocumentFocusIn);
      globalThis.document?.addEventListener?.('keydown', onDocumentKeydown, true);
      listening = true;
    } else if (!open) {
      detachListeners();
    }
  }

  watch(isOpen, syncListeners, { immediate: true });
  onScopeDispose(detachListeners);
}
