<script setup>
import { Keyboard } from 'lucide-vue-next';
import { WORKSPACE_SHORTCUTS } from '../../constants/shortcuts.js';
import BaseModal from './BaseModal.vue';

defineProps({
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
</script>

<template>
  <BaseModal
    :is-open="isOpen"
    title="Keyboard shortcuts"
    size="sm"
    close-label="Close keyboard shortcuts"
    @close="emit('close')"
  >
    <template #icon>
      <Keyboard :size="16" class="shrink-0" style="color: var(--text-tertiary);" aria-hidden="true" />
    </template>

    <ul class="space-y-2.5 list-none p-0 m-0">
      <li
        v-for="item in shortcuts"
        :key="item.description"
        class="flex items-center justify-between gap-4 py-1"
      >
        <span class="text-sm" style="color: var(--text-secondary);">
          {{ item.description }}
        </span>

        <span class="flex items-center gap-1 shrink-0">
          <kbd
            v-for="keyLabel in item.keys"
            :key="keyLabel"
            class="px-1.5 py-0.5 text-xs font-mono font-medium"
            style="
              background-color: var(--surface-inset);
              border-radius: var(--radius-control);
              color: var(--text-primary);
            "
          >
            {{ keyLabel }}
          </kbd>
        </span>
      </li>
    </ul>
  </BaseModal>
</template>
