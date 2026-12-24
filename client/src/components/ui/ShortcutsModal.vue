<script setup>
import { ref } from 'vue';
import { Keyboard, X } from 'lucide-vue-next';
import { WORKSPACE_SHORTCUTS } from '../../constants/shortcuts.js';
import { useDialogFocus } from '../../composables/useDialogFocus.js';

const props = defineProps({
  isOpen: {
    type: Boolean,
    required: true,
  },
  shortcuts: {
    type: Array,
    default: () => WORKSPACE_SHORTCUTS,
  },
});

const emit = defineEmits(['close']);

const panelRef = ref(null);
const closeButtonRef = ref(null);

const { handleKeydown } = useDialogFocus({
  isOpen: () => props.isOpen,
  containerRef: panelRef,
  initialFocusRef: closeButtonRef,
  onClose: () => emit('close'),
});
</script>

<template>
  <Teleport to="body">
    <Transition name="modal-fade">
      <div
        v-if="isOpen"
        class="fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-xs"
        style="background-color: var(--backdrop);"
        @click.self="emit('close')"
        @keydown="handleKeydown"
      >
        <Transition name="modal-panel" appear>
          <div
            v-if="isOpen"
            ref="panelRef"
            role="dialog"
            aria-modal="true"
            aria-labelledby="shortcuts-modal-title"
            class="w-full max-w-md p-6 border"
            style="
              background-color: var(--surface);
              border-color: var(--border-strong);
              border-radius: var(--radius-modal);
              box-shadow: var(--shadow-modal);
              color: var(--text-primary);
            "
          >
            <div class="flex items-center justify-between pb-4 border-b" style="border-color: var(--border-subtle);">
              <div class="flex items-center gap-2.5">
                <span
                  class="w-8 h-8 flex items-center justify-center"
                  style="
                    background-color: var(--accent-soft);
                    color: var(--accent);
                    border-radius: var(--radius-control);
                  "
                  aria-hidden="true"
                >
                  <Keyboard :size="16" />
                </span>
                <h2 id="shortcuts-modal-title" class="text-base font-semibold tracking-tight m-0">
                  Keyboard Shortcuts
                </h2>
              </div>

              <button
                ref="closeButtonRef"
                type="button"
                class="btn-tactile ghost-control min-w-[44px] min-h-[44px] -mr-2 flex items-center justify-center"
                style="border-radius: var(--radius-control);"
                aria-label="Close keyboard shortcuts"
                @click="emit('close')"
              >
                <X :size="16" aria-hidden="true" />
              </button>
            </div>

            <ul class="mt-4 space-y-3 list-none p-0 m-0">
              <li
                v-for="item in shortcuts"
                :key="item.description"
                class="flex items-center justify-between gap-4 py-1.5"
              >
                <span class="text-sm" style="color: var(--text-secondary);">
                  {{ item.description }}
                </span>

                <span class="flex items-center gap-1 shrink-0">
                  <kbd
                    v-for="keyLabel in item.keys"
                    :key="keyLabel"
                    class="px-2 py-1 text-xs font-mono font-medium border"
                    style="
                      background-color: var(--surface-inset);
                      border-color: var(--border-subtle);
                      border-radius: var(--radius-control);
                      color: var(--text-primary);
                    "
                  >
                    {{ keyLabel }}
                  </kbd>
                </span>
              </li>
            </ul>
          </div>
        </Transition>
      </div>
    </Transition>
  </Teleport>
</template>
