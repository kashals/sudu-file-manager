<script setup>
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-vue-next';
import { useToast } from '../../composables/useToast.js';

const { toasts, dismissToast, runToastAction } = useToast();

function getToastAccent(variant) {
  if (variant === 'error') {
    return 'var(--danger)';
  }
  if (variant === 'success') {
    return 'var(--accent)';
  }
  return 'var(--text-secondary)';
}
</script>

<template>
  <Teleport to="body">
    <div
      class="fixed bottom-4 inset-x-4 sm:inset-x-auto sm:right-4 z-[60] flex flex-col items-start sm:items-end gap-2 pointer-events-none"
      aria-label="Notifications"
    >
      <TransitionGroup name="toast-slide">
        <div
          v-for="toast in toasts"
          :key="toast.id"
          class="pointer-events-auto w-fit max-w-[calc(100vw-1.5rem)] sm:min-w-[260px] sm:max-w-[360px] flex items-center gap-2 sm:gap-2.5 pl-3 pr-0.5 py-0.5 sm:pl-3.5 sm:pr-1 sm:py-1 border"
          :role="toast.variant === 'error' ? 'alert' : 'status'"
          :aria-live="toast.variant === 'error' ? 'assertive' : 'polite'"
          style="
            background-color: var(--surface-elevated);
            border-color: var(--border-strong);
            border-radius: var(--radius-card);
            box-shadow: var(--shadow-modal);
            color: var(--text-primary);
          "
        >
          <AlertCircle
            v-if="toast.variant === 'error'"
            :size="15"
            class="shrink-0"
            :style="{ color: getToastAccent(toast.variant) }"
            aria-hidden="true"
          />
          <CheckCircle2
            v-else-if="toast.variant === 'success'"
            :size="15"
            class="shrink-0"
            :style="{ color: getToastAccent(toast.variant) }"
            aria-hidden="true"
          />
          <Info
            v-else
            :size="15"
            class="shrink-0"
            :style="{ color: getToastAccent(toast.variant) }"
            aria-hidden="true"
          />

          <p class="flex-1 text-xs sm:text-sm leading-snug m-0 py-1.5 sm:py-1">{{ toast.message }}</p>

          <button
            v-if="toast.actionLabel && toast.onAction"
            type="button"
            class="btn-tactile min-h-[44px] -my-0.5 px-2 text-xs font-semibold shrink-0"
            style="
              color: var(--accent);
              border-radius: var(--radius-control);
            "
            @click="runToastAction(toast.id)"
          >
            {{ toast.actionLabel }}
          </button>

          <button
            type="button"
            class="btn-tactile ghost-control min-w-[44px] min-h-[44px] -my-0.5 flex items-center justify-center shrink-0"
            style="border-radius: var(--radius-control);"
            aria-label="Dismiss notification"
            @click="dismissToast(toast.id)"
          >
            <X :size="14" aria-hidden="true" />
          </button>
        </div>
      </TransitionGroup>
    </div>
  </Teleport>
</template>
