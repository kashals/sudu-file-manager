import { onMounted, onUnmounted } from 'vue';

const EDITABLE_TAGS = new Set(['INPUT', 'TEXTAREA', 'SELECT']);

export function isEditableTarget(target) {
  if (!target) {
    return false;
  }
  const tagName = typeof target.tagName === 'string' ? target.tagName.toUpperCase() : '';
  return EDITABLE_TAGS.has(tagName) || target.isContentEditable === true;
}

function hasNoModifier(event) {
  return !event.ctrlKey && !event.metaKey && !event.altKey;
}

function triggerPrevented(event, callback) {
  event.preventDefault?.();
  callback?.();
  return true;
}

export function dispatchShortcut(event, handlers = {}) {
  if (!event || !event.key) {
    return false;
  }
  if (event.key === 'Escape') {
    return Boolean(handlers.onEscape?.());
  }
  const lowerKey = event.key.toLowerCase();
  if (event.altKey && !event.ctrlKey && !event.metaKey && !event.shiftKey) {
    if (lowerKey === 't') {
      return triggerPrevented(event, handlers.onToggleTheme);
    }
    if (lowerKey === 'n') {
      return triggerPrevented(event, handlers.onNewNote);
    }
  }
  if ((event.ctrlKey || event.metaKey) && !event.altKey && !event.shiftKey && lowerKey === 'k') {
    return triggerPrevented(event, handlers.onFocusSearch);
  }
  if (hasNoModifier(event) && !isEditableTarget(event.target)) {
    if (event.key === '/') {
      return triggerPrevented(event, handlers.onFocusSearch);
    }
    if (event.key === '?') {
      return triggerPrevented(event, handlers.onToggleShortcuts);
    }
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
