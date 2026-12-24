import { readonly, ref } from 'vue';

const MAX_VISIBLE_TOASTS = 3;
const toasts = ref([]);
const timers = new Map();
let sequence = 0;

function resolveDuration(options) {
  if (typeof options.duration === 'number') {
    return options.duration;
  }
  if (typeof options.onAction === 'function') {
    return 5500;
  }
  return options.variant === 'error' ? 5000 : 3200;
}

export function dismissToast(id) {
  const existingTimer = timers.get(id);
  if (existingTimer) {
    clearTimeout(existingTimer);
    timers.delete(id);
  }
  toasts.value = toasts.value.filter((item) => item.id !== id);
}

export function runToastAction(id) {
  const target = toasts.value.find((item) => item.id === id);
  if (target && typeof target.onAction === 'function') {
    target.onAction();
  }
  dismissToast(id);
}

export function clearToasts() {
  for (const timer of timers.values()) {
    clearTimeout(timer);
  }
  timers.clear();
  toasts.value = [];
}

export function showToast(message, options = {}) {
  const id = `toast-${++sequence}`;
  const duration = resolveDuration(options);
  const toast = {
    id,
    message,
    variant: options.variant || 'info',
    actionLabel: options.actionLabel || null,
    onAction: typeof options.onAction === 'function' ? options.onAction : null,
  };

  if (toasts.value.length >= MAX_VISIBLE_TOASTS) {
    dismissToast(toasts.value[0].id);
  }

  toasts.value = [...toasts.value, toast];

  if (duration > 0) {
    const timer = setTimeout(() => {
      dismissToast(id);
    }, duration);
    timers.set(id, timer);
  }

  return id;
}

export function useToast() {
  return {
    toasts: readonly(toasts),
    showToast,
    dismissToast,
    runToastAction,
    clearToasts,
  };
}
