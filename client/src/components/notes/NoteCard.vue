<script setup>
import { computed, ref } from 'vue';
import { Archive, ArchiveRestore, Check, Pin, PinOff, Trash2 } from 'lucide-vue-next';
import { VIEW_MODES } from '../../constants/notes.js';
import { formatNoteDate } from '../../composables/useNoteFilters.js';

const MAX_INLINE_TAGS = 3;

const props = defineProps({
  note: {
    type: Object,
    required: true,
  },
  folder: {
    type: Object,
    default: null,
  },
  viewMode: {
    type: String,
    default: VIEW_MODES.GRID,
  },
  isSelected: {
    type: Boolean,
    default: false,
  },
  isSelectionMode: {
    type: Boolean,
    default: false,
  },
  isArchivedView: {
    type: Boolean,
    default: false,
  },
  isMutating: {
    type: Boolean,
    default: false,
  },
});

const emit = defineEmits(['toggle-select', 'toggle-pin', 'toggle-archive', 'delete']);

const isDragging = ref(false);

const cardBackground = computed(() =>
  props.isSelected ? 'var(--accent-soft)' : 'var(--surface)'
);

const bodyText = computed(() => {
  const raw = typeof props.note.content === 'string' ? props.note.content : '';
  return raw.trim() ? raw : '';
});

const visibleTags = computed(() => {
  const tags = Array.isArray(props.note.tags) ? props.note.tags : [];
  return tags.slice(0, MAX_INLINE_TAGS);
});

const overflowTagCount = computed(() => {
  const tags = Array.isArray(props.note.tags) ? props.note.tags : [];
  return Math.max(0, tags.length - MAX_INLINE_TAGS);
});

const formattedDate = computed(() => formatNoteDate(props.note.updatedAt));

function handleDragStart(event) {
  if (event.dataTransfer) {
    event.dataTransfer.setData('text/plain', props.note.id);
    event.dataTransfer.effectAllowed = 'move';
  }
  isDragging.value = true;
}

function handleDragEnd() {
  isDragging.value = false;
}
</script>

<template>
  <article
    draggable="true"
    :aria-label="note.title"
    class="group relative transition-opacity duration-150"
    :class="[
      viewMode === VIEW_MODES.LIST
        ? 'px-3.5 py-3 sm:px-4 flex flex-col gap-1.5'
        : 'p-3.5 sm:p-4 flex flex-col justify-between gap-3 min-h-[152px]',
      isDragging ? 'opacity-50' : '',
    ]"
    :style="{
      backgroundColor: cardBackground,
      borderRadius: 'var(--radius-card)',
      boxShadow: isSelected ? 'inset 0 0 0 1.5px var(--border-focus)' : 'var(--shadow-card)',
      color: 'var(--text-primary)',
    }"
    @dragstart="handleDragStart"
    @dragend="handleDragEnd"
  >
    <div class="space-y-1.5 min-w-0">
      <div class="flex items-center gap-2 min-w-0 min-h-[44px] lg:min-h-[24px]">
        <button
          type="button"
          role="checkbox"
          class="btn-tactile min-w-[44px] min-h-[44px] lg:min-w-[24px] lg:min-h-[24px] -ml-2.5 lg:ml-0 flex items-center justify-center shrink-0"
          :class="
            isSelected || isSelectionMode
              ? 'opacity-100'
              : 'opacity-100 lg:opacity-0 lg:group-hover:opacity-100 lg:group-focus-within:opacity-100'
          "
          style="border-radius: var(--radius-control);"
          :aria-checked="isSelected"
          :aria-label="'Select note ' + note.title"
          @click="emit('toggle-select', note.id)"
        >
          <span
            class="w-4 h-4 rounded-[4px] flex items-center justify-center border transition-colors duration-150"
            :style="{
              backgroundColor: isSelected ? 'var(--accent)' : 'transparent',
              borderColor: isSelected ? 'var(--accent)' : 'var(--text-tertiary)',
              color: 'var(--accent-on)',
            }"
            aria-hidden="true"
          >
            <Check v-if="isSelected" :size="11" :stroke-width="2.75" />
          </span>
        </button>

        <Pin
          v-if="note.pinned"
          :size="14"
          class="shrink-0"
          style="color: var(--accent);"
          aria-hidden="true"
        />

        <h3 class="text-[15px] font-semibold leading-snug m-0 truncate flex-1 min-w-0">
          {{ note.title }}
        </h3>
      </div>

      <p
        class="text-sm leading-relaxed m-0 break-words"
        :class="viewMode === VIEW_MODES.LIST ? 'line-clamp-1' : 'line-clamp-3'"
        :style="{ color: bodyText ? 'var(--text-secondary)' : 'var(--text-muted)' }"
      >
        {{ bodyText || 'Empty note' }}
      </p>
    </div>

    <div
      class="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs"
      style="color: var(--text-tertiary);"
    >
      <div class="flex flex-wrap items-center gap-x-3 gap-y-1 min-w-0">
        <span v-if="folder" class="flex items-center gap-1.5 min-w-0">
          <span
            class="w-2 h-2 rounded-full shrink-0"
            :style="{ backgroundColor: folder.color }"
            aria-hidden="true"
          />
          <span class="truncate max-w-[120px]">{{ folder.name }}</span>
        </span>

        <span>{{ note.category }}</span>

        <span v-for="tag in visibleTags" :key="tag" style="color: var(--text-muted);">
          #{{ tag }}
        </span>

        <span v-if="overflowTagCount > 0" class="tabular-nums" style="color: var(--text-muted);">
          +{{ overflowTagCount }}
        </span>
      </div>

      <span v-if="formattedDate" class="tabular-nums shrink-0" style="color: var(--text-muted);">
        {{ formattedDate }}
      </span>
    </div>

    <div
      class="flex items-center justify-end gap-0.5 pt-1 -mb-1.5 -mr-1.5 border-t lg:border-0 lg:pt-0 lg:m-0 lg:absolute lg:top-2.5 lg:right-2.5 lg:pl-2 lg:transition-opacity lg:duration-150"
      :class="
        isSelectionMode
          ? 'opacity-100'
          : 'opacity-100 lg:opacity-0 lg:group-hover:opacity-100 lg:group-focus-within:opacity-100'
      "
      :style="{
        borderColor: 'var(--border-subtle)',
        backgroundColor: cardBackground,
        borderRadius: 'var(--radius-control)',
      }"
    >
      <button
        v-if="!isArchivedView"
        type="button"
        class="btn-tactile ghost-control min-w-[44px] min-h-[44px] lg:min-w-[30px] lg:min-h-[30px] flex items-center justify-center"
        :style="{
          borderRadius: 'var(--radius-control)',
          color: note.pinned ? 'var(--accent)' : undefined,
        }"
        :disabled="isMutating"
        :aria-label="(note.pinned ? 'Unpin note ' : 'Pin note ') + note.title"
        :aria-pressed="note.pinned"
        :title="note.pinned ? 'Unpin note' : 'Pin note'"
        @click="emit('toggle-pin', note)"
      >
        <PinOff v-if="note.pinned" :size="14" aria-hidden="true" />
        <Pin v-else :size="14" aria-hidden="true" />
      </button>

      <button
        type="button"
        class="btn-tactile ghost-control min-w-[44px] min-h-[44px] lg:min-w-[30px] lg:min-h-[30px] flex items-center justify-center"
        style="border-radius: var(--radius-control);"
        :disabled="isMutating"
        :aria-label="(isArchivedView ? 'Restore note ' : 'Archive note ') + note.title"
        :title="isArchivedView ? 'Restore note' : 'Archive note'"
        @click="emit('toggle-archive', note)"
      >
        <ArchiveRestore v-if="isArchivedView" :size="14" aria-hidden="true" />
        <Archive v-else :size="14" aria-hidden="true" />
      </button>

      <button
        type="button"
        class="btn-tactile ghost-control min-w-[44px] min-h-[44px] lg:min-w-[30px] lg:min-h-[30px] flex items-center justify-center"
        style="border-radius: var(--radius-control);"
        :disabled="isMutating"
        :aria-label="'Delete note ' + note.title"
        title="Delete note"
        @click="emit('delete', note)"
      >
        <Trash2 :size="14" aria-hidden="true" />
      </button>
    </div>
  </article>
</template>
