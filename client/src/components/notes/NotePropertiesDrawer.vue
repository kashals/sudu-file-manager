<script setup>
import { ref } from 'vue';
import { X } from 'lucide-vue-next';
import { NOTE_MAX_TAGS, NOTE_TAG_MAX_LENGTH } from '../../constants/notes.js';
import { useIsDesktop } from '../../composables/useIsDesktop.js';
import MobileFullScreenMenu from '../layout/MobileFullScreenMenu.vue';
import NotePropertiesFields from './NotePropertiesFields.vue';

const props = defineProps({
  isOpen: {
    type: Boolean,
    required: true,
  },
  category: {
    type: String,
    required: true,
  },
  folderId: {
    type: String,
    default: '',
  },
  tags: {
    type: Array,
    required: true,
  },
  pinned: {
    type: Boolean,
    default: false,
  },
  autoSaveEnabled: {
    type: Boolean,
    default: true,
  },
  isArchivedNote: {
    type: Boolean,
    default: false,
  },
  categoryOptions: {
    type: Array,
    required: true,
  },
  folderOptions: {
    type: Array,
    required: true,
  },
  createdAt: {
    type: String,
    default: null,
  },
  updatedAt: {
    type: String,
    default: null,
  },
});

const emit = defineEmits([
  'update:category',
  'update:folderId',
  'update:tags',
  'update:pinned',
  'update:autoSaveEnabled',
  'close',
]);

const isDesktop = useIsDesktop();
const tagDraftInput = ref('');
const tagError = ref(null);

function addTagFromInput() {
  tagError.value = null;
  const cleaned = tagDraftInput.value.replace(/,/g, '').trim();
  if (!cleaned) {
    tagDraftInput.value = '';
    return true;
  }
  if (cleaned.length > NOTE_TAG_MAX_LENGTH) {
    tagError.value = `Tag must not exceed ${NOTE_TAG_MAX_LENGTH} characters`;
    return false;
  }
  if (props.tags.some((existing) => existing.toLowerCase() === cleaned.toLowerCase())) {
    tagError.value = 'Tag already added';
    return false;
  }
  if (props.tags.length >= NOTE_MAX_TAGS) {
    tagError.value = `At most ${NOTE_MAX_TAGS} tags are allowed`;
    return false;
  }
  emit('update:tags', [...props.tags, cleaned]);
  tagDraftInput.value = '';
  return true;
}

function handleTagKeydown(event) {
  if (event.key === 'Enter' || event.key === ',') {
    event.preventDefault();
    event.stopPropagation();
    addTagFromInput();
  } else if (event.key === 'Backspace' && !tagDraftInput.value && props.tags.length > 0) {
    emit('update:tags', props.tags.slice(0, -1));
    tagError.value = null;
  }
}

function removeTag(tagToRemove) {
  emit(
    'update:tags',
    props.tags.filter((tag) => tag !== tagToRemove)
  );
  tagError.value = null;
}

function togglePresetTag(presetLabel) {
  tagError.value = null;
  const target = presetLabel.toLowerCase();
  if (props.tags.some((tag) => tag.toLowerCase() === target)) {
    emit(
      'update:tags',
      props.tags.filter((tag) => tag.toLowerCase() !== target)
    );
    return;
  }
  if (props.tags.length >= NOTE_MAX_TAGS) {
    tagError.value = `At most ${NOTE_MAX_TAGS} tags are allowed`;
    return;
  }
  emit('update:tags', [...props.tags, presetLabel]);
}

function flushPendingTag() {
  if (!tagDraftInput.value.trim()) {
    return true;
  }
  return addTagFromInput();
}

function clearTagDraft() {
  tagDraftInput.value = '';
  tagError.value = null;
}

defineExpose({ flushPendingTag, clearTagDraft });
</script>

<template>
  <aside
    aria-label="Note properties"
    :aria-hidden="!isOpen || !isDesktop"
    :inert="!isOpen || !isDesktop"
    class="hidden lg:flex editor-properties-shell"
    :class="{ 'is-open': isOpen }"
  >
    <div
      class="editor-properties-panel w-[296px] shrink-0 h-full overflow-y-auto p-5 border-r flex flex-col gap-5"
      style="
        background-color: var(--surface);
        border-color: var(--border-subtle);
        color: var(--text-primary);
      "
    >
      <div class="flex items-center justify-between gap-2 pb-3 border-b" style="border-color: var(--border-subtle);">
        <h2 class="text-sm font-semibold m-0">Properties</h2>

        <button
          type="button"
          class="btn-tactile ghost-control min-w-[30px] min-h-[30px] -mr-2 flex items-center justify-center"
          style="border-radius: var(--radius-control);"
          aria-label="Close properties panel"
          @click="emit('close')"
        >
          <X :size="16" aria-hidden="true" />
        </button>
      </div>

      <NotePropertiesFields
        :category="category"
        :folder-id="folderId"
        :tags="tags"
        :pinned="pinned"
        :auto-save-enabled="autoSaveEnabled"
        :is-archived-note="isArchivedNote"
        :category-options="categoryOptions"
        :folder-options="folderOptions"
        :created-at="createdAt"
        :updated-at="updatedAt"
        :tag-draft-input="tagDraftInput"
        :tag-error="tagError"
        @update:category="emit('update:category', $event)"
        @update:folder-id="emit('update:folderId', $event)"
        @update:pinned="emit('update:pinned', $event)"
        @update:auto-save-enabled="emit('update:autoSaveEnabled', $event)"
        @update:tag-draft-input="tagDraftInput = $event"
        @add-tag="addTagFromInput"
        @tag-keydown="handleTagKeydown"
        @remove-tag="removeTag"
        @toggle-preset-tag="togglePresetTag"
        @clear-tag-error="tagError = null"
      />
    </div>
  </aside>

  <MobileFullScreenMenu
    :is-open="isOpen && !isDesktop"
    :teleport="false"
    top-offset="56px"
    z-index-class="z-[52]"
    aria-label="Note properties"
  >
    <p class="text-xs font-medium m-0 -mb-2" style="color: var(--text-tertiary);">
      Properties
    </p>

    <NotePropertiesFields
      :category="category"
      :folder-id="folderId"
      :tags="tags"
      :pinned="pinned"
      :auto-save-enabled="autoSaveEnabled"
      :is-archived-note="isArchivedNote"
      :category-options="categoryOptions"
      :folder-options="folderOptions"
      :created-at="createdAt"
      :updated-at="updatedAt"
      :tag-draft-input="tagDraftInput"
      :tag-error="tagError"
      @update:category="emit('update:category', $event)"
      @update:folder-id="emit('update:folderId', $event)"
      @update:pinned="emit('update:pinned', $event)"
      @update:auto-save-enabled="emit('update:autoSaveEnabled', $event)"
      @update:tag-draft-input="tagDraftInput = $event"
      @add-tag="addTagFromInput"
      @tag-keydown="handleTagKeydown"
      @remove-tag="removeTag"
      @toggle-preset-tag="togglePresetTag"
      @clear-tag-error="tagError = null"
    />
  </MobileFullScreenMenu>
</template>
