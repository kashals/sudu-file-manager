<script setup>
import { computed, ref, useId } from 'vue';
import { X } from 'lucide-vue-next';
import { useDialogFocus } from '../../composables/useDialogFocus.js';

const MODAL_SIZE_CLASSES = {
  sm: 'max-w-[380px]',
  md: 'max-w-[440px]',
  lg: 'max-w-[600px]',
};

const props = defineProps({
  isOpen: {
    type: Boolean,
    required: true,
  },
  title: {
    type: String,
    required: true,
  },
  size: {
    type: String,
    default: 'sm',
  },
  canClose: {
    type: Boolean,
    default: true,
  },
  closeLabel: {
    type: String,
    default: 'Close dialog',
  },
  describedById: {
    type: String,
    default: null,
  },
});

const emit = defineEmits(['close']);

const panelRef = ref(null);
const titleId = useId();

const sizeClass = computed(() => MODAL_SIZE_CLASSES[props.size] || MODAL_SIZE_CLASSES.sm);

function handleClose() {
  if (props.canClose) {
    emit('close');
  }
}

useDialogFocus({
  isOpen: () => props.isOpen,
  containerRef: panelRef,
  onClose: handleClose,
  canClose: () => props.canClose,
});
</script>

<template>
  <Teleport to="body">
    <Transition name="modal-fade">
      <div
        v-if="isOpen"
        class="fixed inset-0 z-[55] flex items-center justify-center p-4"
        style="background-color: var(--backdrop);"
        @click.self="handleClose"
      >
        <Transition name="modal-panel" appear>
          <div
            v-if="isOpen"
            ref="panelRef"
            role="dialog"
            aria-modal="true"
            tabindex="-1"
            :aria-labelledby="titleId"
            :aria-describedby="describedById || undefined"
            class="w-full max-h-[calc(100dvh-2rem)] flex flex-col overflow-hidden"
            :class="sizeClass"
            style="
              background-color: var(--surface);
              border-radius: var(--radius-modal);
              box-shadow: var(--shadow-modal);
              color: var(--text-primary);
            "
          >
            <div class="flex items-center justify-between gap-3 px-5 pt-4 pb-3 shrink-0">
              <div class="flex items-center gap-2 min-w-0">
                <slot name="icon" />
                <h2 :id="titleId" class="text-[15px] font-semibold leading-snug m-0 truncate">
                  {{ title }}
                </h2>
              </div>

              <button
                type="button"
                class="btn-tactile ghost-control min-w-[44px] min-h-[44px] lg:min-w-[32px] lg:min-h-[32px] -mr-1.5 flex items-center justify-center shrink-0"
                style="border-radius: var(--radius-control);"
                :aria-label="closeLabel"
                :disabled="!canClose"
                @click="handleClose"
              >
                <X :size="16" aria-hidden="true" />
              </button>
            </div>

            <div class="px-5 pb-5 overflow-y-auto flex-1 min-h-0">
              <slot />
            </div>

            <div
              v-if="$slots.footer"
              class="px-5 py-3.5 border-t flex items-center justify-end gap-2 shrink-0"
              style="border-color: var(--border-subtle);"
            >
              <slot name="footer" />
            </div>
          </div>
        </Transition>
      </div>
    </Transition>
  </Teleport>
</template>
