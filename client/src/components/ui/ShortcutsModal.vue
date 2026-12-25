<script setup>
import { computed } from 'vue';
import { Keyboard } from 'lucide-vue-next';
import { EDITOR_SHORTCUTS, WORKSPACE_SHORTCUTS } from '../../constants/shortcuts.js';
import BaseModal from './BaseModal.vue';

const props = defineProps({
  isOpen: {
    type: Boolean,
    required: true,
  },
  shortcuts: {
    type: Array,
    default: () => WORKSPACE_SHORTCUTS,
  },
  editorShortcuts: {
    type: Array,
    default: () => EDITOR_SHORTCUTS,
  },
});

const emit = defineEmits(['close']);

const shortcutSections = computed(() => [
  { id: 'workspace', title: 'Workspace', items: props.shortcuts },
  { id: 'editor', title: 'Editor', items: props.editorShortcuts },
]);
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

    <div class="space-y-5">
      <section
        v-for="(section, index) in shortcutSections"
        :key="section.id"
        :aria-label="`${section.title} shortcuts`"
        :class="index > 0 ? 'pt-4 border-t' : ''"
        :style="index > 0 ? { borderColor: 'var(--border-subtle)' } : undefined"
      >
        <h3 class="text-xs font-semibold m-0 mb-2" style="color: var(--text-tertiary);">
          {{ section.title }}
        </h3>

        <ul class="space-y-2 list-none p-0 m-0">
          <li
            v-for="item in section.items"
            :key="item.description"
            class="flex items-center justify-between gap-4 py-0.5"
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
      </section>
    </div>
  </BaseModal>
</template>
