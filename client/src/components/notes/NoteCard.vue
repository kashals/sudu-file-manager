<script setup>
import { computed, ref } from 'vue';
import { Archive, ArchiveRestore, Check, MoreVertical, Pin, PinOff, Trash2 } from 'lucide-vue-next';
import { VIEW_MODES } from '../../constants/notes.js';
import { formatNoteDate } from '../../composables/useNoteFilters.js';
import { useLongPress } from '../../composables/useLongPress.js';
import { useIsDesktop } from '../../composables/useIsDesktop.js';
import { countWordsAndChars, getCardPreviewText } from '../../utils/noteContent.js';
import { getTagStyle } from '../../utils/tagStyles.js';
import { attachMiniCardDragImage, writeDraggedNotes } from '../../utils/dragPreview.js';

const GRID_MAX_INLINE_TAGS = 3;
const LIST_MAX_INLINE_TAGS = 2;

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
  dragNoteIds: {
    type: Array,
    default: () => [],
  },
  isDragDimmed: {
    type: Boolean,
    default: false,
  },
});

const emit = defineEmits([
  'open',
  'open-actions',
  'toggle-select',
  'toggle-pin',
  'toggle-archive',
  'delete',
  'drag-start',
  'drag-end',
]);

const isDragging = ref(false);
const isDesktop = useIsDesktop();
const isMobileSelectionTap = computed(() => props.isSelectionMode && !isDesktop.value);
const primaryActionLabel = computed(
  () => (isMobileSelectionTap.value ? 'Toggle selection for ' : 'Open note ') + props.note.title
);

const longPress = useLongPress({
  onLongPress: () => emit('open-actions', props.note),
});

const isListMode = computed(() => props.viewMode === VIEW_MODES.LIST);

const cardBackground = computed(() =>
  props.isSelected ? 'var(--accent-soft)' : 'var(--surface)'
);

const previewText = computed(() => getCardPreviewText(props.note.content, props.note.title));
const wordCount = computed(() => countWordsAndChars(props.note.content).words);

const maxInlineTags = computed(() =>
  isListMode.value ? LIST_MAX_INLINE_TAGS : GRID_MAX_INLINE_TAGS
);

const visibleTags = computed(() => {
  const tags = Array.isArray(props.note.tags) ? props.note.tags : [];
  return tags.slice(0, maxInlineTags.value);
});

const overflowTagCount = computed(() => {
  const tags = Array.isArray(props.note.tags) ? props.note.tags : [];
  return Math.max(0, tags.length - maxInlineTags.value);
});

const formattedDate = computed(() => formatNoteDate(props.note.updatedAt));

const cardActions = computed(() => {
  const actions = [];
  if (!props.isArchivedView) {
    actions.push({
      id: 'pin',
      icon: props.note.pinned ? PinOff : Pin,
      label: (props.note.pinned ? 'Unpin note ' : 'Pin note ') + props.note.title,
      title: props.note.pinned ? 'Unpin note' : 'Pin note',
      pressed: props.note.pinned,
      activeColor: props.note.pinned ? 'var(--accent)' : undefined,
      onClick: () => emit('toggle-pin', props.note),
    });
  }
  actions.push(
    {
      id: 'archive',
      icon: props.isArchivedView ? ArchiveRestore : Archive,
      label: (props.isArchivedView ? 'Restore note ' : 'Archive note ') + props.note.title,
      title: props.isArchivedView ? 'Restore note' : 'Archive note',
      onClick: () => emit('toggle-archive', props.note),
    },
    {
      id: 'delete',
      icon: Trash2,
      label: 'Delete note ' + props.note.title,
      title: 'Delete note',
      onClick: () => emit('delete', props.note),
    }
  );
  return actions;
});

const cardActionsRevealClass = computed(() =>
  props.isSelectionMode
    ? 'lg:opacity-100 lg:pointer-events-auto'
    : 'lg:opacity-0 lg:pointer-events-none lg:group-hover:opacity-100 lg:group-hover:pointer-events-auto lg:group-focus-within:opacity-100 lg:group-focus-within:pointer-events-auto'
);

function handlePrimaryClick() {
  if (isMobileSelectionTap.value) {
    emit('toggle-select', props.note.id);
    return;
  }
  emit('open', props.note);
}

function handleContextMenu() {
  longPress.cancel();
  emit('open-actions', props.note);
}

function handleDragStart(event) {
  longPress.cancel();
  const idsToDrag = props.dragNoteIds.length > 0 ? props.dragNoteIds : [props.note.id];
  writeDraggedNotes(event.dataTransfer, idsToDrag);
  attachMiniCardDragImage(event.dataTransfer, {
    title: props.note.title,
    count: idsToDrag.length,
  });
  isDragging.value = true;
  emit('drag-start', idsToDrag);
}

function handleDragEnd() {
  isDragging.value = false;
  emit('drag-end');
}
</script>

<template>
  <article
    draggable="true"
    :aria-label="note.title"
    class="group note-card-interactive relative"
    :class="[
      isListMode
        ? 'px-4 py-3 flex flex-col gap-1.5 lg:grid lg:grid-cols-[24px_minmax(0,1fr)_116px_86px_84px_88px] lg:items-center lg:gap-x-3 lg:gap-y-0 lg:py-2.5'
        : 'p-4 flex flex-col justify-between gap-3.5 min-h-[140px] sm:min-h-[176px]',
      isDragging || isDragDimmed ? 'opacity-45' : '',
      longPress.isPressing.value ? 'scale-[0.985] select-none' : '',
    ]"
    :style="{
      backgroundColor: cardBackground,
      borderRadius: 'var(--radius-card)',
      boxShadow: isSelected ? 'inset 0 0 0 1.5px var(--border-focus)' : 'var(--shadow-card)',
      color: 'var(--text-primary)',
      touchAction: 'pan-y',
    }"
    @dragstart="handleDragStart"
    @dragend="handleDragEnd"
    @pointerdown="longPress.onPointerDown"
    @pointermove="longPress.onPointerMove"
    @pointerup="longPress.onPointerUp"
    @pointercancel="longPress.onPointerCancel"
    @click.capture="longPress.onClickCapture"
    @contextmenu.prevent="handleContextMenu"
  >
    <template v-if="isListMode">
      <div class="flex items-start justify-between gap-2 min-w-0 lg:contents">
        <button
          data-no-longpress
          type="button"
          role="checkbox"
          class="btn-tactile min-w-[44px] min-h-[44px] lg:min-w-[24px] lg:min-h-[24px] -my-2 -ml-2.5 lg:my-0 lg:ml-0 items-center justify-center shrink-0"
          :class="isSelectionMode ? 'flex' : 'hidden lg:flex'"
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

        <button
          type="button"
          class="btn-tactile flex-1 min-w-0 text-left py-0.5 lg:py-0"
          style="border-radius: var(--radius-control);"
          :aria-label="primaryActionLabel"
          @click="handlePrimaryClick"
        >
          <div class="flex items-center gap-2 min-w-0">
            <Pin
              v-if="note.pinned"
              :size="13"
              class="shrink-0"
              style="color: var(--accent);"
              aria-hidden="true"
            />
            <h3 class="text-[15.5px] font-semibold leading-snug m-0 truncate min-w-0">
              {{ note.title }}
            </h3>
            <div v-if="visibleTags.length > 0" class="hidden sm:flex items-center gap-1 shrink-0">
              <span
                v-for="tag in visibleTags"
                :key="tag"
                class="inline-flex items-center px-1.5 py-0.5 text-[11px] font-medium max-w-[92px]"
                style="border-radius: var(--radius-control);"
                :style="getTagStyle(tag)"
              >
                <span class="truncate">#{{ tag }}</span>
              </span>

              <span
                v-if="overflowTagCount > 0"
                class="text-[11px] font-medium tabular-nums shrink-0"
                style="color: var(--text-tertiary);"
              >
                +{{ overflowTagCount }}
              </span>
            </div>
          </div>

          <p
            class="mt-0.5 text-[13px] leading-snug m-0 truncate"
            :style="{ color: previewText ? 'var(--text-secondary)' : 'var(--text-muted)' }"
          >
            {{ previewText || 'No additional text' }}
          </p>
        </button>

        <button
          v-if="!isSelectionMode"
          data-no-longpress
          type="button"
          class="btn-tactile ghost-control lg:hidden min-w-[44px] min-h-[44px] -my-2 -mr-2 flex items-center justify-center shrink-0"
          style="border-radius: var(--radius-control);"
          :disabled="isMutating"
          :aria-label="'Actions for ' + note.title"
          @click="emit('open-actions', note)"
        >
          <MoreVertical :size="16" aria-hidden="true" />
        </button>
      </div>

      <div class="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs min-w-0 lg:contents">
        <span
          class="inline-flex items-center gap-1.5 min-w-0 max-w-[116px] text-xs"
          :style="{ color: folder ? 'var(--text-tertiary)' : 'var(--text-muted)' }"
        >
          <span
            v-if="folder"
            class="w-2 h-2 rounded-full shrink-0"
            :style="{ backgroundColor: folder.color }"
            aria-hidden="true"
          />
          <span class="truncate">{{ folder ? folder.name : 'Unassigned' }}</span>
        </span>

        <span class="inline-flex items-center min-w-0">
          <span
            class="inline-flex items-center px-2 py-0.5 text-[11px] font-medium max-w-full truncate"
            style="
              background-color: var(--surface-inset);
              color: var(--text-secondary);
              border-radius: var(--radius-control);
            "
          >
            {{ note.category }}
          </span>
        </span>

        <span
          class="text-[11px] tabular-nums lg:text-right truncate ml-auto lg:ml-0"
          style="color: var(--text-muted);"
        >
          {{ formattedDate }}
        </span>
      </div>

      <div
        data-no-longpress
        class="hidden lg:flex items-center justify-end gap-0.5 shrink-0 transition-opacity duration-150"
        :class="cardActionsRevealClass"
      >
        <button
          v-for="action in cardActions"
          :key="action.id"
          type="button"
          class="btn-tactile ghost-control min-w-[28px] min-h-[28px] flex items-center justify-center"
          :style="{ borderRadius: 'var(--radius-control)', color: action.activeColor }"
          :disabled="isMutating"
          :aria-label="action.label"
          :aria-pressed="action.pressed"
          :title="action.title"
          @click="action.onClick"
        >
          <component :is="action.icon" :size="14" aria-hidden="true" />
        </button>
      </div>
    </template>

    <template v-else>
      <div class="space-y-2.5 lg:space-y-3 min-w-0">
        <div class="flex items-start justify-between gap-2 min-w-0 lg:block lg:space-y-3">
          <div class="contents lg:flex lg:items-center lg:justify-between lg:gap-2 lg:min-w-0 lg:min-h-[28px]">
            <div class="contents lg:flex lg:items-center lg:gap-2 lg:min-w-0 lg:flex-1">
              <button
                data-no-longpress
                type="button"
                role="checkbox"
                class="btn-tactile min-w-[44px] min-h-[44px] lg:min-w-[24px] lg:min-h-[24px] -my-2 -ml-2.5 lg:my-0 lg:ml-0 items-center justify-center shrink-0"
                :class="isSelectionMode ? 'flex' : 'hidden lg:flex'"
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
                :size="13"
                class="hidden lg:block shrink-0"
                style="color: var(--accent);"
                aria-hidden="true"
              />

              <span
                v-if="folder"
                class="hidden lg:flex items-center gap-1.5 min-w-0 text-xs"
                style="color: var(--text-tertiary);"
              >
                <span
                  class="w-2 h-2 rounded-full shrink-0"
                  :style="{ backgroundColor: folder.color }"
                  aria-hidden="true"
                />
                <span class="truncate">{{ folder.name }}</span>
              </span>
            </div>

            <span
              class="hidden lg:inline-flex items-center px-2 py-0.5 text-[11px] font-medium shrink-0"
              style="
                background-color: var(--surface-inset);
                color: var(--text-secondary);
                border-radius: var(--radius-control);
              "
            >
              {{ note.category }}
            </span>
          </div>

          <button
            type="button"
            class="btn-tactile block flex-1 lg:flex-none w-full text-left space-y-1.5 min-w-0"
            style="border-radius: var(--radius-control);"
            :aria-label="primaryActionLabel"
            @click="handlePrimaryClick"
          >
            <div class="flex items-center gap-1.5 min-w-0">
              <Pin
                v-if="note.pinned"
                :size="13"
                class="lg:hidden shrink-0"
                style="color: var(--accent);"
                aria-hidden="true"
              />
              <h3 class="text-[17px] font-semibold leading-snug m-0 truncate min-w-0">
                {{ note.title }}
              </h3>
            </div>

            <p
              class="text-[13.5px] leading-relaxed m-0 line-clamp-2 break-words"
              :style="{ color: previewText ? 'var(--text-secondary)' : 'var(--text-muted)' }"
            >
              {{ previewText || 'No additional text' }}
            </p>
          </button>

          <button
            v-if="!isSelectionMode"
            data-no-longpress
            type="button"
            class="btn-tactile ghost-control lg:hidden min-w-[44px] min-h-[44px] -mt-2.5 -mb-2 -mr-2 flex items-center justify-center shrink-0"
            style="border-radius: var(--radius-control);"
            :disabled="isMutating"
            :aria-label="'Actions for ' + note.title"
            @click="emit('open-actions', note)"
          >
            <MoreVertical :size="16" aria-hidden="true" />
          </button>
        </div>

        <div
          v-if="folder || visibleTags.length > 0"
          class="flex flex-wrap items-center gap-1.5 min-w-0"
          :class="visibleTags.length === 0 ? 'lg:hidden' : ''"
        >
          <span
            v-if="folder"
            class="inline-flex lg:hidden items-center gap-1.5 min-w-0 max-w-[140px] text-xs mr-1"
            style="color: var(--text-tertiary);"
          >
            <span
              class="w-2 h-2 rounded-full shrink-0"
              :style="{ backgroundColor: folder.color }"
              aria-hidden="true"
            />
            <span class="truncate">{{ folder.name }}</span>
          </span>

          <span
            v-for="tag in visibleTags"
            :key="tag"
            class="inline-flex items-center px-2 py-0.5 text-[11px] font-medium max-w-[118px]"
            style="border-radius: var(--radius-control);"
            :style="getTagStyle(tag)"
          >
            <span class="truncate">#{{ tag }}</span>
          </span>

          <span
            v-if="overflowTagCount > 0"
            class="text-[11px] font-medium tabular-nums shrink-0"
            style="color: var(--text-tertiary);"
          >
            +{{ overflowTagCount }}
          </span>
        </div>
      </div>

      <div
        class="pt-2.5 border-t flex items-center justify-between gap-2 min-h-[30px]"
        style="border-color: var(--border-subtle);"
      >
        <div
          class="flex items-center gap-2.5 text-[11px] tabular-nums min-w-0"
          style="color: var(--text-muted);"
        >
          <span v-if="wordCount > 0" class="shrink-0">
            {{ wordCount }} {{ wordCount === 1 ? 'word' : 'words' }}
          </span>
          <span v-if="formattedDate" class="truncate">
            {{ formattedDate }}
          </span>
        </div>

        <span
          class="inline-flex lg:hidden items-center px-2 py-0.5 text-[11px] font-medium shrink-0"
          style="
            background-color: var(--surface-inset);
            color: var(--text-secondary);
            border-radius: var(--radius-control);
          "
        >
          {{ note.category }}
        </span>

        <div
          data-no-longpress
          class="hidden lg:flex items-center gap-0.5 shrink-0 transition-opacity duration-150"
          :class="cardActionsRevealClass"
        >
          <button
            v-for="action in cardActions"
            :key="action.id"
            type="button"
            class="btn-tactile ghost-control min-w-[28px] min-h-[28px] flex items-center justify-center"
            :style="{ borderRadius: 'var(--radius-control)', color: action.activeColor }"
            :disabled="isMutating"
            :aria-label="action.label"
            :aria-pressed="action.pressed"
            :title="action.title"
            @click="action.onClick"
          >
            <component :is="action.icon" :size="14" aria-hidden="true" />
          </button>
        </div>
      </div>
    </template>
  </article>
</template>
