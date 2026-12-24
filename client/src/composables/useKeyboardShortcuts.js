import { onMounted, onUnmounted } from 'vue';

const EDITABLE_TAGS = new Set(['INPUT', 'TEXTAREA', 'SELECT']);

export function isEditableTarget(target) {
  if (!target) {
    return false;
  }
  const tagName = typeof target.tagName === 'string' ? target.tagName.toUpperCase() : '';
  return EDITABLE_TAGS.has(tagName) || target.isContentEditable === true;
}

export function dispatchShortcut(event, handlers = {}) {
  if (!event || !event.key) {
    return false;
  }

  if (event.key === 'Escape') {
    const handled = handlers.onEscape?.();
    return Boolean(handled);
  }

  if (event.altKey && !event.ctrlKey && !event.metaKey && event.key.toLowerCase() === 't') {
    event.preventDefault?.();
    handlers.onToggleTheme?.();
    return true;
  }

  if (
    event.key === '?'
    && !event.ctrlKey
    && !event.metaKey
    && !event.altKey
    && !isEditableTarget(event.target)
  ) {
    event.preventDefault?.();
    handlers.onToggleShortcuts?.();
    return true;
  }

  return false;
}

export function useKeyboardShortcuts(handlers) {
  function onKeydown(event) {
    dispatchShortcut(event, handlers);
  }

  onMounted(() => {
    window.addEventListener('keydown', onKeydown);
  });

  onUnmounted(() => {
    window.removeEventListener('keydown', onKeydown);
  });
}
