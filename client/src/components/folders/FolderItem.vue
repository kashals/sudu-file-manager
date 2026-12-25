<script setup>
import { Pencil, Trash2 } from 'lucide-vue-next';
import { createNoteDropTarget } from '../../composables/useNoteDropTarget.js';

const props = defineProps({
  folder: {
    type: Object,
    required: true,
  },
  isActive: {
    type: Boolean,
    default: false,
  },
});

const emit = defineEmits(['select', 'edit', 'delete', 'drop-notes']);

const dropTarget = createNoteDropTarget((noteIds) => {
  emit('drop-notes', { folderId: props.folder.id, noteIds });
});
</script>

<template>
  <li
    class="group nav-row relative flex items-center gap-1 pr-2.5 min-h-[44px] lg:min-h-[36px]"
    style="border-radius: var(--radius-control);"
    :class="{
      'nav-row-active': isActive,
      'nav-row-drop': dropTarget.isDragOver.value,
    }"
    @dragenter="dropTarget.onDragEnter"
    @dragover="dropTarget.onDragOver"
    @dragleave="dropTarget.onDragLeave"
    @drop="dropTarget.onDrop"
  >
    <button
      type="button"
      class="flex-1 min-w-0 min-h-[44px] lg:min-h-[36px] pl-2.5 pr-1 flex items-center gap-2.5 text-left after:content-[''] after:absolute after:inset-0"
      style="border-radius: var(--radius-control);"
      :aria-current="isActive ? 'page' : undefined"
      @click="emit('select', folder.id)"
    >
      <span
        class="w-2.5 h-2.5 rounded-full shrink-0"
        :style="{ backgroundColor: folder.color }"
        aria-hidden="true"
      />
      <span class="truncate text-sm">{{ folder.name }}</span>
    </button>

    <div
      class="relative z-10 flex items-center shrink-0 opacity-100 lg:max-w-0 lg:overflow-hidden lg:opacity-0 lg:pointer-events-none lg:group-hover:max-w-[64px] lg:group-hover:overflow-visible lg:group-hover:opacity-100 lg:group-hover:pointer-events-auto lg:group-focus-within:max-w-[64px] lg:group-focus-within:overflow-visible lg:group-focus-within:opacity-100 lg:group-focus-within:pointer-events-auto transition-[max-width,opacity] duration-150"
    >
      <button
        type="button"
        class="btn-tactile folder-row-action min-w-[44px] min-h-[44px] lg:min-w-[28px] lg:min-h-[28px] flex items-center justify-center"
        style="border-radius: var(--radius-control);"
        :aria-label="'Edit folder ' + folder.name"
        title="Edit folder"
        @click="emit('edit', folder)"
      >
        <Pencil :size="14" aria-hidden="true" />
      </button>

      <button
        type="button"
        class="btn-tactile folder-row-action folder-row-action-danger min-w-[44px] min-h-[44px] lg:min-w-[28px] lg:min-h-[28px] flex items-center justify-center"
        style="border-radius: var(--radius-control);"
        :aria-label="'Delete folder ' + folder.name"
        title="Delete folder"
        @click="emit('delete', folder)"
      >
        <Trash2 :size="14" aria-hidden="true" />
      </button>
    </div>

    <span
      class="text-xs tabular-nums shrink-0 pl-1 pointer-events-none"
      :style="{ color: isActive ? 'var(--text-secondary)' : 'var(--text-tertiary)' }"
    >
      {{ folder.noteCount }}
    </span>
  </li>
</template>
