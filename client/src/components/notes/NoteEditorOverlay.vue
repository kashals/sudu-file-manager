<script setup>
import { computed, nextTick, onScopeDispose, ref, shallowRef, useId, watch } from 'vue';
import { Editor, EditorContent } from '@tiptap/vue-3';
import { StarterKit } from '@tiptap/starter-kit';
import { TextAlign } from '@tiptap/extension-text-align';
import { TaskList } from '@tiptap/extension-task-list';
import { TaskItem } from '@tiptap/extension-task-item';
import { Placeholder } from '@tiptap/extension-placeholder';
import { Check, Keyboard, Menu, Pin, X } from 'lucide-vue-next';
import {
  AUTO_DERIVED_TITLE_MAX_LENGTH,
  DEFAULT_NOTE_CATEGORY,
  NOTE_CATEGORIES,
  NOTE_CONTENT_MAX_LENGTH,
  NOTE_TITLE_MAX_LENGTH,
} from '../../constants/notes.js';
import {
  countWordsAndCharsFromPlainText,
  deriveTitleFromPlainText,
  extractPlainText,
  toEditorContent,
} from '../../utils/noteContent.js';
import { getTagStyle } from '../../utils/tagStyles.js';
import { validateNoteInput } from '../../composables/useNotes.js';
import {
  clearNoteDraft,
  DEFAULT_AUTOSAVE_DELAY_MS,
  readAutoSaveEnabled,
  readNoteDraft,
  useAutoSave,
  writeAutoSaveEnabled,
  writeNoteDraft,
} from '../../composables/useAutoSave.js';
import { useDialogFocus } from '../../composables/useDialogFocus.js';
import { useIsDesktop } from '../../composables/useIsDesktop.js';
import EditorToolbar from './EditorToolbar.vue';
import NotePropertiesDrawer from './NotePropertiesDrawer.vue';

const props = defineProps({
  isOpen: {
    type: Boolean,
    required: true,
  },
  note: {
    type: Object,
    default: null,
  },
  folders: {
    type: Array,
    required: true,
  },
  defaultFolderId: {
    type: String,
    default: null,
  },
  isSubmitting: {
    type: Boolean,
    default: false,
  },
  serverError: {
    type: String,
    default: null,
  },
  onAutoSave: {
    type: Function,
    default: null,
  },
  onAutoCreate: {
    type: Function,
    default: null,
  },
});

const emit = defineEmits(['submit', 'close', 'close-saved', 'request-discard', 'clear-error', 'open-shortcuts']);

const overlayRef = ref(null);
const titleInputRef = ref(null);
const propertiesButtonRef = ref(null);
const propertiesRef = ref(null);
const titleId = useId();
const errorId = useId();

const editor = shallowRef(null);
const editorRevision = ref(0);
const activeNoteId = ref(null);
const localCreatedAt = ref(null);
const localUpdatedAt = ref(null);
const title = ref('');
const content = ref('');
const category = ref(DEFAULT_NOTE_CATEGORY);
const folderId = ref('');
const pinned = ref(false);
const tags = ref([]);
const autoSaveEnabled = ref(readAutoSaveEnabled());
const isDesktop = useIsDesktop();
const isPropertiesOpen = ref(false);
const isMobilePropertiesOpen = computed(() => isPropertiesOpen.value && !isDesktop.value);
const isFlushingSave = ref(false);
const isBusy = computed(() => props.isSubmitting || isFlushingSave.value);
const validationError = ref(null);
const savedSnapshot = ref('');
const hasDraftRestored = ref(false);
const isInitializing = ref(false);

let draftTimer = null;
let editorSessionId = 0;

function clearDraftTimer() {
  if (draftTimer !== null) {
    clearTimeout(draftTimer);
    draftTimer = null;
  }
}

function buildSnapshot(values) {
  return JSON.stringify({
    title: values.title,
    content: values.content,
    category: values.category || DEFAULT_NOTE_CATEGORY,
    folderId: values.folderId || '',
    pinned: Boolean(values.pinned),
    tags: values.tags,
  });
}

const plainText = computed(() => extractPlainText(content.value));
const isContentEmpty = computed(() => plainText.value.trim().length === 0);
const normalizedContent = computed(() =>
  typeof content.value === 'string' && !isContentEmpty.value ? content.value : ''
);
const derivedTitle = computed(() =>
  deriveTitleFromPlainText(plainText.value, AUTO_DERIVED_TITLE_MAX_LENGTH)
);
const effectiveTitle = computed(() => {
  const explicit = typeof title.value === 'string' ? title.value.trim() : '';
  return explicit || derivedTitle.value;
});
const MARKUP_WARNING_THRESHOLD = 18500;
const counts = computed(() => countWordsAndCharsFromPlainText(plainText.value));
const wordCountSummary = computed(
  () =>
    `${counts.value.words} ${counts.value.words === 1 ? 'word' : 'words'} · ${counts.value.chars} ${counts.value.chars === 1 ? 'character' : 'characters'}`
);
const isNearMarkupLimit = computed(
  () => normalizedContent.value.length >= MARKUP_WARNING_THRESHOLD
);
const canDiscardLocalDraft = computed(
  () => !activeNoteId.value && hasDraftRestored.value
);

const currentSnapshot = computed(() =>
  buildSnapshot({
    title: effectiveTitle.value,
    content: normalizedContent.value,
    category: category.value,
    folderId: folderId.value,
    pinned: pinned.value,
    tags: tags.value,
  })
);

const isArchivedNote = computed(() => Boolean(props.note?.archived));
const isDirty = computed(() => currentSnapshot.value !== savedSnapshot.value);
const displayError = computed(() => validationError.value || props.serverError);
const headerTitle = computed(() => effectiveTitle.value || 'Untitled note');

const selectedFolder = computed(
  () => props.folders.find((item) => item.id === folderId.value) || null
);

const categoryOptions = computed(() => {
  const base = [...NOTE_CATEGORIES];
  const current = props.note?.category?.trim();
  if (current && !base.some((item) => item.toLowerCase() === current.toLowerCase())) {
    base.push(current);
  }
  return base.map((item) => ({ value: item, label: item }));
});

const folderOptions = computed(() => [
  { value: '', label: 'Unassigned' },
  ...props.folders.map((folder) => ({
    value: folder.id,
    label: folder.name,
    color: folder.color,
  })),
]);

const autoSave = useAutoSave({
  delayMs: DEFAULT_AUTOSAVE_DELAY_MS,
  onSave: (payload) => runAutoSaveRequest(payload),
});

async function runAutoSaveRequest(payload) {
  const session = editorSessionId;
  const saved = await executeRemoteSave(payload, session);
  if (session === editorSessionId && props.isOpen) {
    applySavedMetadata(saved, payload);
  }
  return saved;
}

async function executeRemoteSave(payload, session) {
  if (activeNoteId.value && props.onAutoSave) {
    return props.onAutoSave(activeNoteId.value, payload);
  }
  if (!activeNoteId.value && props.onAutoCreate) {
    const created = await props.onAutoCreate(payload);
    if (created?.id && session === editorSessionId && props.isOpen) {
      activeNoteId.value = created.id;
      clearNoteDraft();
      hasDraftRestored.value = false;
    }
    return created;
  }
  return null;
}

function applySavedMetadata(saved, payload) {
  if (!saved) {
    return;
  }
  localCreatedAt.value = saved.createdAt || localCreatedAt.value;
  localUpdatedAt.value = saved.updatedAt || localUpdatedAt.value;
  const stored = saved.content ?? payload.content;
  const savedHasText = typeof stored === 'string' && extractPlainText(stored).trim().length > 0;
  savedSnapshot.value = buildSnapshot({
    title: saved.title || payload.title,
    content: savedHasText ? stored : '',
    category: saved.category || payload.category,
    folderId: saved.folderId || '',
    pinned: Boolean(saved.pinned),
    tags: Array.isArray(saved.tags) ? saved.tags : payload.tags,
  });
}

const STATUS_TONE_COLORS = {
  saved: { dot: 'var(--accent)', text: 'var(--text-tertiary)' },
  pending: { dot: 'var(--warning)', text: 'var(--text-tertiary)' },
  error: { dot: 'var(--danger)', text: 'var(--danger)' },
};

const statusNotice = computed(() => {
  if (!props.isOpen) {
    return null;
  }
  if (autoSave.status.value === 'saving') {
    return { text: 'Saving...', tone: 'pending' };
  }
  if (autoSave.status.value === 'error') {
    return { text: autoSave.errorMessage.value || 'Save failed', tone: 'error' };
  }
  if (autoSave.status.value === 'unsaved' || isDirty.value) {
    return { text: 'Unsaved', tone: 'pending' };
  }
  if (autoSave.status.value === 'saved') {
    return { text: 'Saved', tone: 'saved' };
  }
  if (!activeNoteId.value && hasDraftRestored.value) {
    return { text: 'Draft saved locally', tone: 'pending' };
  }
  return null;
});

function destroyEditor() {
  if (editor.value) {
    editor.value.destroy();
    editor.value = null;
  }
}

function mountEditor(initialHtml) {
  destroyEditor();
  editor.value = new Editor({
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2, 3] },
        codeBlock: false,
        link: false,
      }),
      TextAlign.configure({
        types: ['heading', 'paragraph'],
      }),
      TaskList,
      TaskItem.configure({ nested: true }),
      Placeholder.configure({
        placeholder: 'Write your note...',
      }),
    ],
    content: initialHtml,
    onUpdate: ({ editor: instance }) => {
      if (!isInitializing.value) {
        content.value = instance.getHTML();
      }
    },
    onTransaction: () => {
      editorRevision.value += 1;
    },
  });
}

function populateFromExistingNote(note) {
  activeNoteId.value = note.id;
  localCreatedAt.value = note.createdAt || null;
  localUpdatedAt.value = note.updatedAt || null;
  title.value = note.title || '';
  content.value = toEditorContent(note.content || '');
  category.value = note.category || DEFAULT_NOTE_CATEGORY;
  folderId.value = note.folderId || '';
  pinned.value = !note.archived && Boolean(note.pinned);
  tags.value = Array.isArray(note.tags) ? [...note.tags] : [];
  savedSnapshot.value = currentSnapshot.value;
}

function populateNewNoteOrDraft() {
  activeNoteId.value = null;
  localCreatedAt.value = null;
  localUpdatedAt.value = null;
  const blankValues = {
    title: '',
    content: '',
    category: DEFAULT_NOTE_CATEGORY,
    folderId: props.defaultFolderId || '',
    pinned: false,
    tags: [],
  };
  savedSnapshot.value = buildSnapshot(blankValues);

  const storedDraft = readNoteDraft();
  if (storedDraft && (storedDraft.title || storedDraft.content || storedDraft.tags?.length)) {
    title.value = typeof storedDraft.title === 'string' ? storedDraft.title : '';
    content.value = toEditorContent(typeof storedDraft.content === 'string' ? storedDraft.content : '');
    category.value =
      typeof storedDraft.category === 'string' && storedDraft.category.trim()
        ? storedDraft.category
        : DEFAULT_NOTE_CATEGORY;
    const hasValidDraftFolder =
      typeof storedDraft.folderId === 'string'
      && (!storedDraft.folderId || props.folders.some((folder) => folder.id === storedDraft.folderId));
    folderId.value = hasValidDraftFolder
      ? storedDraft.folderId
      : props.defaultFolderId || '';
    pinned.value = Boolean(storedDraft.pinned);
    tags.value = Array.isArray(storedDraft.tags) ? [...storedDraft.tags] : [];
    hasDraftRestored.value = true;
    return;
  }

  title.value = blankValues.title;
  content.value = blankValues.content;
  category.value = blankValues.category;
  folderId.value = blankValues.folderId;
  pinned.value = blankValues.pinned;
  tags.value = blankValues.tags;
}

function openEditorSession() {
  editorSessionId += 1;
  isFlushingSave.value = false;
  isInitializing.value = true;
  clearDraftTimer();
  autoSave.reset();
  validationError.value = null;
  hasDraftRestored.value = false;
  isPropertiesOpen.value = false;
  propertiesRef.value?.clearTagDraft?.();

  if (props.note) {
    populateFromExistingNote(props.note);
  } else {
    populateNewNoteOrDraft();
  }
  mountEditor(toEditorContent(content.value));
  isInitializing.value = false;
}

watch(
  [() => props.isOpen, () => props.note],
  ([open]) => {
    if (open) {
      openEditorSession();
    } else {
      editorSessionId += 1;
      isFlushingSave.value = false;
      clearDraftTimer();
      autoSave.stop();
      isPropertiesOpen.value = false;
      destroyEditor();
    }
  },
  { immediate: true }
);

function buildFormPayloadInput() {
  return {
    title: title.value,
    content: normalizedContent.value,
    category: category.value,
    tags: tags.value,
    pinned: pinned.value,
    archived: Boolean(props.note?.archived),
    folderId: folderId.value || null,
  };
}

function scheduleDraftPersistence() {
  clearDraftTimer();
  const hasAnyContent = Boolean(title.value.trim() || normalizedContent.value || tags.value.length > 0);
  if (!hasAnyContent) {
    clearNoteDraft();
    hasDraftRestored.value = false;
    return;
  }
  draftTimer = setTimeout(() => {
    draftTimer = null;
    writeNoteDraft({
      title: title.value,
      content: normalizedContent.value,
      category: category.value,
      folderId: folderId.value,
      pinned: pinned.value,
      tags: tags.value,
    });
    hasDraftRestored.value = true;
  }, 500);
}

watch(currentSnapshot, () => {
  if (!props.isOpen || isInitializing.value) {
    return;
  }
  if (validationError.value) {
    validationError.value = null;
  }
  if (props.serverError) {
    emit('clear-error');
  }

  if (autoSaveEnabled.value && (activeNoteId.value ? props.onAutoSave : props.onAutoCreate)) {
    if (!isDirty.value) {
      return;
    }
    const validation = validateNoteInput(buildFormPayloadInput());
    if (validation.valid) {
      autoSave.schedule(validation.payload);
    } else {
      autoSave.stop();
    }
    return;
  }

  if (!activeNoteId.value) {
    scheduleDraftPersistence();
  }
});

function handleAutoSaveToggle(nextEnabled) {
  autoSaveEnabled.value = nextEnabled;
  writeAutoSaveEnabled(nextEnabled);
  if (!nextEnabled) {
    autoSave.stop();
    if (!activeNoteId.value) {
      scheduleDraftPersistence();
    }
    return;
  }
  clearDraftTimer();
  if (isDirty.value && (activeNoteId.value ? props.onAutoSave : props.onAutoCreate)) {
    const validation = validateNoteInput(buildFormPayloadInput());
    if (validation.valid) {
      autoSave.schedule(validation.payload);
    }
  }
}

function clearErrors() {
  validationError.value = null;
  if (props.serverError) {
    emit('clear-error');
  }
}

function discardLocalDraft() {
  clearDraftTimer();
  clearNoteDraft();
  hasDraftRestored.value = false;
  title.value = '';
  content.value = '';
  category.value = DEFAULT_NOTE_CATEGORY;
  folderId.value = props.defaultFolderId || '';
  pinned.value = false;
  tags.value = [];
  validationError.value = null;
  propertiesRef.value?.clearTagDraft?.();
  mountEditor('');
  titleInputRef.value?.focus?.();
}

function focusEditorBody() {
  editor.value?.commands.focus('end');
}

function closePropertiesDrawer() {
  isPropertiesOpen.value = false;
  nextTick(() => {
    propertiesButtonRef.value?.focus?.();
  });
}

function handleAttemptClose() {
  if (isBusy.value) {
    return;
  }
  if (isDirty.value) {
    clearDraftTimer();
    autoSave.stop();
    emit('request-discard');
    return;
  }
  emit('close');
}

function handleDialogEscape() {
  if (isBusy.value) {
    return;
  }
  if (isPropertiesOpen.value) {
    closePropertiesDrawer();
    return;
  }
  handleAttemptClose();
}

async function handleSubmit() {
  if (isBusy.value) {
    return;
  }
  if (propertiesRef.value?.flushPendingTag && !propertiesRef.value.flushPendingTag()) {
    isPropertiesOpen.value = true;
    return;
  }
  const result = validateNoteInput(buildFormPayloadInput());
  if (!result.valid) {
    validationError.value = result.error;
    titleInputRef.value?.focus?.();
    return;
  }
  const session = editorSessionId;
  isFlushingSave.value = true;
  try {
    clearDraftTimer();
    autoSave.stop();
    await autoSave.waitForIdle();
    if (session !== editorSessionId || !props.isOpen) {
      return;
    }
    if (activeNoteId.value && !isDirty.value && !props.serverError && autoSave.status.value !== 'error') {
      emit('close-saved');
      return;
    }
    const finalValidation = validateNoteInput(buildFormPayloadInput());
    if (!finalValidation.valid) {
      validationError.value = finalValidation.error;
      return;
    }
    emit('submit', {
      mode: activeNoteId.value ? 'edit' : 'create',
      noteId: activeNoteId.value,
      payload: finalValidation.payload,
    });
  } finally {
    isFlushingSave.value = false;
  }
}

function handleOverlayKeydown(event) {
  const isSaveHotkey =
    (event.ctrlKey || event.metaKey)
    && !event.altKey
    && !event.shiftKey
    && event.key.toLowerCase() === 's';
  if (isSaveHotkey) {
    event.preventDefault();
    handleSubmit();
  }
}

useDialogFocus({
  isOpen: () => props.isOpen,
  containerRef: overlayRef,
  onClose: handleDialogEscape,
  canClose: () => !isBusy.value,
});

onScopeDispose(() => {
  clearDraftTimer();
  destroyEditor();
});
</script>

<template>
  <Teleport to="body">
    <Transition name="editor-overlay">
      <div
        v-if="isOpen"
        ref="overlayRef"
        role="dialog"
        aria-modal="true"
        tabindex="-1"
        :aria-label="headerTitle"
        class="fixed inset-0 z-50 flex flex-col"
        style="background-color: var(--canvas); color: var(--text-primary);"
        @keydown="handleOverlayKeydown"
      >
        <header
          class="editor-overlay-header h-[56px] px-3 sm:px-5 border-b flex items-center justify-between gap-2 shrink-0 transition-[background-color,border-color] duration-150"
          :class="{ 'is-properties-open': isPropertiesOpen }"
        >
          <div class="flex items-center gap-2 min-w-0">
            <button
              ref="propertiesButtonRef"
              type="button"
              class="btn-tactile ghost-control min-w-[44px] min-h-[44px] lg:min-w-[36px] lg:min-h-[36px] flex items-center justify-center shrink-0"
              :style="{
                borderRadius: 'var(--radius-control)',
                backgroundColor: isPropertiesOpen ? 'var(--accent-soft)' : undefined,
                color: isPropertiesOpen ? 'var(--accent)' : undefined,
              }"
              :aria-expanded="isPropertiesOpen"
              :aria-label="isPropertiesOpen ? 'Close note properties' : 'Open note properties'"
              :title="isPropertiesOpen ? 'Close properties' : 'Open properties'"
              @click="isPropertiesOpen = !isPropertiesOpen"
            >
              <span class="relative w-[18px] h-[18px] flex items-center justify-center" aria-hidden="true">
                <Menu
                  :size="18"
                  class="menu-icon-swap absolute"
                  :class="isPropertiesOpen ? 'opacity-0 rotate-90 scale-75' : 'opacity-100 rotate-0 scale-100'"
                />
                <X
                  :size="18"
                  class="menu-icon-swap absolute"
                  :class="isPropertiesOpen ? 'opacity-100 rotate-0 scale-100' : 'opacity-0 -rotate-90 scale-75'"
                />
              </span>
            </button>

            <span
              class="h-4 w-px shrink-0"
              style="background-color: var(--border-subtle);"
              aria-hidden="true"
            />

            <span
              class="text-sm font-medium truncate max-w-[36ch] sm:max-w-[44ch] lg:max-w-[56ch]"
              style="color: var(--text-secondary);"
            >
              {{ headerTitle }}
            </span>
          </div>

          <div class="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <span
              v-if="statusNotice"
              class="inline-flex items-center gap-1.5 text-xs px-1.5 truncate max-w-[120px] sm:max-w-[180px]"
              :style="{ color: STATUS_TONE_COLORS[statusNotice.tone].text }"
            >
              <span
                class="w-1.5 h-1.5 rounded-full shrink-0"
                :style="{ backgroundColor: STATUS_TONE_COLORS[statusNotice.tone].dot }"
                aria-hidden="true"
              />
              <span class="truncate">{{ statusNotice.text }}</span>
            </span>

            <button
              type="button"
              class="hidden lg:flex btn-tactile ghost-control min-w-[34px] min-h-[34px] items-center justify-center shrink-0"
              style="border-radius: var(--radius-control);"
              aria-label="Keyboard shortcuts"
              title="Keyboard shortcuts"
              @click="emit('open-shortcuts')"
            >
              <Keyboard :size="16" aria-hidden="true" />
            </button>

            <span
              class="hidden h-4 w-px mx-0.5 shrink-0"
              :class="statusNotice ? 'sm:block' : 'lg:block'"
              style="background-color: var(--border-subtle);"
              aria-hidden="true"
            />

            <button
              type="button"
              class="btn-tactile editor-action-secondary min-w-[44px] min-h-[44px] sm:min-w-0 sm:min-h-[34px] sm:px-3 text-[13px] font-medium flex items-center justify-center gap-1.5"
              style="border-radius: var(--radius-control);"
              :disabled="isBusy"
              aria-label="Close note editor"
              @click="handleAttemptClose"
            >
              <X :size="18" class="sm:hidden" aria-hidden="true" />
              <X :size="14" class="hidden sm:block" aria-hidden="true" />
              <span class="hidden sm:inline">Close</span>
            </button>

            <button
              type="button"
              class="btn-tactile editor-action-primary min-w-[44px] min-h-[44px] sm:min-w-0 sm:min-h-[34px] sm:px-3.5 text-[13px] font-semibold flex items-center justify-center gap-1.5 disabled:opacity-60"
              style="border-radius: var(--radius-control);"
              :disabled="isBusy"
              aria-label="Save and close note"
              title="Save and close (Ctrl+S)"
              @click="handleSubmit"
            >
              <Check :size="15" :stroke-width="2.4" aria-hidden="true" />
              <span class="hidden sm:inline">{{ isBusy ? 'Saving...' : 'Save and close' }}</span>
            </button>
          </div>
        </header>

        <EditorToolbar :editor="editor" :revision="editorRevision" :inert="isMobilePropertiesOpen" />

        <div class="flex-1 flex min-h-0 relative overflow-hidden">
          <NotePropertiesDrawer
            ref="propertiesRef"
            :is-open="isPropertiesOpen"
            :category="category"
            :folder-id="folderId"
            :tags="tags"
            :pinned="pinned"
            :auto-save-enabled="autoSaveEnabled"
            :is-archived-note="isArchivedNote"
            :category-options="categoryOptions"
            :folder-options="folderOptions"
            :created-at="localCreatedAt"
            :updated-at="localUpdatedAt"
            @update:category="category = $event"
            @update:folder-id="folderId = $event"
            @update:tags="tags = $event"
            @update:pinned="pinned = $event"
            @update:auto-save-enabled="handleAutoSaveToggle"
            @close="closePropertiesDrawer"
          />

          <div
            :inert="isMobilePropertiesOpen"
            class="flex-1 min-w-0 overflow-y-auto px-0 sm:px-4 lg:px-6 sm:py-4 lg:py-5"
            style="background-color: var(--canvas);"
          >
            <div
              class="editor-sheet mx-auto w-full max-w-[1160px] min-h-full px-5 py-6 sm:px-10 sm:py-8 lg:px-14 lg:py-10 rounded-none flex flex-col"
            >
              <label :for="titleId" class="sr-only">Note title</label>
              <input
                :id="titleId"
                ref="titleInputRef"
                v-model="title"
                data-initial-focus
                type="text"
                :maxlength="NOTE_TITLE_MAX_LENGTH"
                :aria-invalid="Boolean(displayError)"
                :aria-describedby="displayError ? errorId : undefined"
                :placeholder="derivedTitle || 'Untitled note'"
                autocomplete="off"
                class="editor-title-input w-full bg-transparent border-0 p-0 text-2xl sm:text-[32px] font-bold leading-tight"
                style="color: var(--text-primary);"
                @input="clearErrors"
                @keydown.enter.prevent="focusEditorBody"
              />

              <div
                class="mt-3 pb-4 border-b flex items-start justify-between gap-4 text-xs"
                style="border-color: var(--border-subtle); color: var(--text-tertiary);"
              >
                <button
                  type="button"
                  class="btn-tactile flex-1 min-w-0 text-left flex flex-wrap items-center gap-x-3 gap-y-1"
                  aria-label="Open note properties"
                  @click="isPropertiesOpen = true"
                >
                  <span v-if="selectedFolder" class="flex items-center gap-1.5">
                    <span
                      class="w-2 h-2 rounded-full shrink-0"
                      :style="{ backgroundColor: selectedFolder.color }"
                      aria-hidden="true"
                    />
                    <span>{{ selectedFolder.name }}</span>
                  </span>
                  <span v-else>Unassigned</span>

                  <span>{{ category }}</span>

                  <span v-if="pinned" class="inline-flex items-center gap-1" style="color: var(--accent);">
                    <Pin :size="11" aria-hidden="true" />
                    <span>Pinned</span>
                  </span>

                  <span
                    v-for="tag in tags"
                    :key="tag"
                    class="inline-flex items-center px-1.5 py-0.5 text-[11px] font-medium max-w-[140px]"
                    style="border-radius: var(--radius-control);"
                    :style="getTagStyle(tag)"
                  >
                    <span class="truncate">#{{ tag }}</span>
                  </span>
                </button>

                <div class="hidden lg:flex items-center gap-3 shrink-0 tabular-nums">
                  <span v-if="isNearMarkupLimit" style="color: var(--warning);">
                    {{ normalizedContent.length }}/{{ NOTE_CONTENT_MAX_LENGTH }} markup
                  </span>

                  <span>{{ wordCountSummary }}</span>

                  <button
                    v-if="canDiscardLocalDraft"
                    type="button"
                    class="btn-tactile underline font-medium"
                    style="color: var(--text-secondary);"
                    @click="discardLocalDraft"
                  >
                    Discard draft
                  </button>
                </div>
              </div>

              <p
                v-if="displayError"
                :id="errorId"
                role="alert"
                class="mt-3 mb-0 text-xs font-medium"
                style="color: var(--danger);"
              >
                {{ displayError }}
              </p>

              <EditorContent :editor="editor" class="note-editor-prose mt-5" />
            </div>
          </div>
        </div>

        <footer
          :inert="isMobilePropertiesOpen"
          class="lg:hidden min-h-[46px] px-4 sm:px-6 border-t flex items-center justify-between gap-3 text-xs shrink-0"
          style="
            background-color: var(--surface);
            border-color: var(--border-subtle);
            color: var(--text-tertiary);
          "
        >
          <div class="flex items-center gap-3 min-w-0">
            <span class="tabular-nums truncate">
              {{ wordCountSummary }}
            </span>

            <span
              v-if="isNearMarkupLimit"
              class="tabular-nums shrink-0"
              style="color: var(--warning);"
            >
              {{ normalizedContent.length }}/{{ NOTE_CONTENT_MAX_LENGTH }} markup
            </span>
          </div>

          <div class="flex items-center gap-1 shrink-0 -mr-2">
            <button
              v-if="canDiscardLocalDraft"
              type="button"
              class="btn-tactile ghost-control min-h-[44px] px-2.5 text-xs font-medium underline"
              style="border-radius: var(--radius-control); color: var(--text-secondary);"
              @click="discardLocalDraft"
            >
              Discard draft
            </button>

            <button
              type="button"
              class="btn-tactile ghost-control min-w-[44px] min-h-[44px] px-2.5 flex items-center justify-center gap-1.5 text-xs font-medium"
              style="border-radius: var(--radius-control);"
              aria-label="Keyboard shortcuts"
              title="Keyboard shortcuts"
              @click="emit('open-shortcuts')"
            >
              <Keyboard :size="14" aria-hidden="true" />
              <span class="hidden sm:inline">Shortcuts</span>
            </button>
          </div>
        </footer>
      </div>
    </Transition>
  </Teleport>
</template>
