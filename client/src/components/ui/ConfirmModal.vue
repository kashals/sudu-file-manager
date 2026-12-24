<script setup>
import { ref } from 'vue';
import { AlertTriangle, X } from 'lucide-vue-next';
import { useDialogFocus } from '../../composables/useDialogFocus.js';

const props = defineProps({
  isOpen: {
    type: Boolean,
    required: true,
  },
  title: {
    type: String,
    required: true,
  },
  message: {
    type: String,
    required: true,
  },
  confirmLabel: {
    type: String,
    default: 'Confirm',
  },
  cancelLabel: {
    type: String,
    default: 'Cancel',
  },
  variant: {
    type: String,
    default: 'danger',
  },
  isSubmitting: {
    type: Boolean,
    default: false,
  },
});

const emit = defineEmits(['confirm', 'cancel']);

const panelRef = ref(null);
const cancelButtonRef = ref(null);

function handleCancel() {
  if (!props.isSubmitting) {
    emit('cancel');
  }
}

const { handleKeydown } = useDialogFocus({
  isOpen: () => props.isOpen,
  containerRef: panelRef,
  initialFocusRef: cancelButtonRef,
  onClose: handleCancel,
  canClose: () => !props.isSubmitting,
});
</script>

<template>
  <Teleport to="body">
    <Transition name="modal-fade">
      <div
        v-if="isOpen"
        class="fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-xs"
        style="background-color: var(--backdrop);"
        @click.self="handleCancel"
        @keydown="handleKeydown"
      >
        <Transition name="modal-panel" appear>
          <div
            v-if="isOpen"
            ref="panelRef"
            role="dialog"
            aria-modal="true"
            aria-labelledby="confirm-modal-title"
            aria-describedby="confirm-modal-message"
            class="w-full max-w-md p-6 border"
            style="
              background-color: var(--surface);
              border-color: var(--border-strong);
              border-radius: var(--radius-modal);
              box-shadow: var(--shadow-modal);
              color: var(--text-primary);
            "
          >
            <div class="flex items-start justify-between gap-4">
              <div class="flex items-start gap-3">
                <span
                  class="w-10 h-10 flex items-center justify-center shrink-0"
                  :style="{
                    backgroundColor: variant === 'danger' ? 'var(--danger-soft)' : 'var(--accent-soft)',
                    color: variant === 'danger' ? 'var(--danger)' : 'var(--accent)',
                    borderRadius: 'var(--radius-control)',
                  }"
                  aria-hidden="true"
                >
                  <AlertTriangle :size="18" />
                </span>
                <div>
                  <h2 id="confirm-modal-title" class="text-base font-semibold tracking-tight m-0">
                    {{ title }}
                  </h2>
                  <p
                    id="confirm-modal-message"
                    class="mt-1.5 text-sm leading-relaxed mb-0"
                    style="color: var(--text-secondary);"
                  >
                    {{ message }}
                  </p>
                </div>
              </div>

              <button
                type="button"
                class="btn-tactile ghost-control min-w-[44px] min-h-[44px] -mt-2 -mr-2 flex items-center justify-center shrink-0"
                style="border-radius: var(--radius-control);"
                aria-label="Close confirmation dialog"
                :disabled="isSubmitting"
                @click="handleCancel"
              >
                <X :size="16" aria-hidden="true" />
              </button>
            </div>

            <div class="mt-6 flex items-center justify-end gap-2.5">
              <button
                ref="cancelButtonRef"
                type="button"
                class="btn-tactile surface-control min-h-[44px] px-4 text-sm font-medium border"
                style="border-radius: var(--radius-control);"
                :disabled="isSubmitting"
                @click="handleCancel"
              >
                {{ cancelLabel }}
              </button>

              <button
                type="button"
                class="btn-tactile min-h-[44px] px-4 text-sm font-semibold disabled:opacity-60"
                :style="{
                  backgroundColor: variant === 'danger' ? 'var(--danger-solid)' : 'var(--accent)',
                  color: variant === 'danger' ? '#ffffff' : 'var(--accent-on)',
                  borderRadius: 'var(--radius-control)',
                }"
                :disabled="isSubmitting"
                @click="emit('confirm')"
              >
                {{ isSubmitting ? 'Working...' : confirmLabel }}
              </button>
            </div>
          </div>
        </Transition>
      </div>
    </Transition>
  </Teleport>
</template>
