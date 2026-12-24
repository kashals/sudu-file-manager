<script setup>
import { ref } from 'vue';
import { Pencil, Trash2 } from 'lucide-vue-next';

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

const emit = defineEmits(['select', 'edit', 'delete', 'drop-note']);

const isDragOver = ref(false);
let dragEnterDepth = 0;

function isSupportedDrag(event) {
  const types = event.dataTransfer?.types;
  return !types || types.length === 0 || Array.from(types).includes('text/plain');
}

function handleDragEnter(event) {
  if (!isSupportedDrag(event)) {
    return;
  }
  event.preventDefault();
  dragEnterDepth += 1;
  isDragOver.value = true;
}

function handleDragOver(event) {
  if (!isSupportedDrag(event)) {
    return;
  }
  event.preventDefault();
  if (event.dataTransfer) {
    event.dataTransfer.dropEffect = 'move';
  }
}

function handleDragLeave() {
  dragEnterDepth = Math.max(0, dragEnterDepth - 1);
  if (dragEnterDepth === 0) {
    isDragOver.value = false;
  }
}

function resetDragState() {
  dragEnterDepth = 0;
  isDragOver.value = false;
}

function handleDrop(event) {
  event.preventDefault();
  resetDragState();
  const noteId = event.dataTransfer?.getData('text/plain')?.trim();
  if (noteId) {
    emit('drop-note', { folderId: props.folder.id, noteId });
  }
}
</script>

<template>
  <li
    class="group flex items-center gap-1"
    style="border-radius: var(--radius-control);"
    :class="isDragOver ? 'nav-row-drop' : ''"
    @dragenter="handleDragEnter"
    @dragover="handleDragOver"
    @dragleave="handleDragLeave"
    @dragend="resetDragState"
    @drop="handleDrop"
  >
    <button
      type="button"
      class="btn-tactile nav-row flex-1 min-w-0 min-h-[44px] lg:min-h-[36px] px-2.5 flex items-center justify-between gap-2 text-left"
      style="border-radius: var(--radius-control);"
      :class="{ 'nav-row-active': isActive }"
      :aria-current="isActive ? 'page' : undefined"
      @click="emit('select', folder.id)"
    >
      <span class="flex items-center gap-2.5 min-w-0">
        <span
          class="w-2.5 h-2.5 rounded-full shrink-0"
          :style="{ backgroundColor: folder.color }"
          aria-hidden="true"
        />
        <span class="truncate text-sm">{{ folder.name }}</span>
      </span>

      <span
        class="text-xs tabular-nums shrink-0"
        :style="{ color: isActive ? 'var(--text-secondary)' : 'var(--text-tertiary)' }"
      >
        {{ folder.noteCount }}
      </span>
    </button>

    <div
      class="flex items-center shrink-0 opacity-100 lg:opacity-0 lg:group-hover:opacity-100 lg:group-focus-within:opacity-100 transition-opacity duration-150"
    >
      <button
        type="button"
        class="btn-tactile ghost-control min-w-[44px] min-h-[44px] lg:min-w-[30px] lg:min-h-[30px] flex items-center justify-center"
        style="border-radius: var(--radius-control);"
        :aria-label="'Edit folder ' + folder.name"
        title="Edit folder"
        @click="emit('edit', folder)"
      >
        <Pencil :size="14" aria-hidden="true" />
      </button>

      <button
        type="button"
        class="btn-tactile ghost-control min-w-[44px] min-h-[44px] lg:min-w-[30px] lg:min-h-[30px] flex items-center justify-center"
        style="border-radius: var(--radius-control);"
        :aria-label="'Delete folder ' + folder.name"
        title="Delete folder"
        @click="emit('delete', folder)"
      >
        <Trash2 :size="14" aria-hidden="true" />
      </button>
    </div>
  </li>
</template>
