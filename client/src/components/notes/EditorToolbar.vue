<script setup>
import { computed } from 'vue';
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  Bold,
  Heading1,
  Heading2,
  Heading3,
  Indent,
  Italic,
  List,
  ListChecks,
  ListOrdered,
  Outdent,
  Quote,
  Redo2,
  Underline,
  Undo2,
} from 'lucide-vue-next';

const props = defineProps({
  editor: {
    type: Object,
    default: null,
  },
  revision: {
    type: Number,
    default: 0,
  },
});

function getActiveListItemType(editor) {
  if (!editor) {
    return null;
  }
  if (editor.isActive('taskItem')) {
    return 'taskItem';
  }
  if (editor.isActive('listItem')) {
    return 'listItem';
  }
  return null;
}

const toolbarGroups = computed(() => {
  void props.revision;
  const editor = props.editor;
  const listType = getActiveListItemType(editor);

  return [
    {
      id: 'history',
      buttons: [
        {
          id: 'undo',
          label: 'Undo',
          icon: Undo2,
          toggle: false,
          active: false,
          disabled: !editor?.can().undo(),
          action: () => editor?.chain().focus().undo().run(),
        },
        {
          id: 'redo',
          label: 'Redo',
          icon: Redo2,
          toggle: false,
          active: false,
          disabled: !editor?.can().redo(),
          action: () => editor?.chain().focus().redo().run(),
        },
      ],
    },
    {
      id: 'inline',
      buttons: [
        {
          id: 'bold',
          label: 'Bold',
          icon: Bold,
          toggle: true,
          active: Boolean(editor?.isActive('bold')),
          disabled: !editor,
          action: () => editor?.chain().focus().toggleBold().run(),
        },
        {
          id: 'italic',
          label: 'Italic',
          icon: Italic,
          toggle: true,
          active: Boolean(editor?.isActive('italic')),
          disabled: !editor,
          action: () => editor?.chain().focus().toggleItalic().run(),
        },
        {
          id: 'underline',
          label: 'Underline',
          icon: Underline,
          toggle: true,
          active: Boolean(editor?.isActive('underline')),
          disabled: !editor,
          action: () => editor?.chain().focus().toggleUnderline().run(),
        },
      ],
    },
    {
      id: 'headings',
      buttons: [
        {
          id: 'h1',
          label: 'Heading 1',
          icon: Heading1,
          toggle: true,
          active: Boolean(editor?.isActive('heading', { level: 1 })),
          disabled: !editor,
          action: () => editor?.chain().focus().toggleHeading({ level: 1 }).run(),
        },
        {
          id: 'h2',
          label: 'Heading 2',
          icon: Heading2,
          toggle: true,
          active: Boolean(editor?.isActive('heading', { level: 2 })),
          disabled: !editor,
          action: () => editor?.chain().focus().toggleHeading({ level: 2 }).run(),
        },
        {
          id: 'h3',
          label: 'Heading 3',
          icon: Heading3,
          toggle: true,
          active: Boolean(editor?.isActive('heading', { level: 3 })),
          disabled: !editor,
          action: () => editor?.chain().focus().toggleHeading({ level: 3 }).run(),
        },
      ],
    },
    {
      id: 'alignment',
      buttons: [
        {
          id: 'align-left',
          label: 'Align left',
          icon: AlignLeft,
          toggle: true,
          active: Boolean(editor?.isActive({ textAlign: 'left' })),
          disabled: !editor,
          action: () => editor?.chain().focus().toggleTextAlign('left').run(),
        },
        {
          id: 'align-center',
          label: 'Align center',
          icon: AlignCenter,
          toggle: true,
          active: Boolean(editor?.isActive({ textAlign: 'center' })),
          disabled: !editor,
          action: () => editor?.chain().focus().toggleTextAlign('center').run(),
        },
        {
          id: 'align-right',
          label: 'Align right',
          icon: AlignRight,
          toggle: true,
          active: Boolean(editor?.isActive({ textAlign: 'right' })),
          disabled: !editor,
          action: () => editor?.chain().focus().toggleTextAlign('right').run(),
        },
        {
          id: 'align-justify',
          label: 'Justify',
          icon: AlignJustify,
          toggle: true,
          active: Boolean(editor?.isActive({ textAlign: 'justify' })),
          disabled: !editor,
          action: () => editor?.chain().focus().toggleTextAlign('justify').run(),
        },
      ],
    },
    {
      id: 'blocks',
      buttons: [
        {
          id: 'bullet-list',
          label: 'Bullet list',
          icon: List,
          toggle: true,
          active: Boolean(editor?.isActive('bulletList')),
          disabled: !editor,
          action: () => editor?.chain().focus().toggleBulletList().run(),
        },
        {
          id: 'ordered-list',
          label: 'Numbered list',
          icon: ListOrdered,
          toggle: true,
          active: Boolean(editor?.isActive('orderedList')),
          disabled: !editor,
          action: () => editor?.chain().focus().toggleOrderedList().run(),
        },
        {
          id: 'task-list',
          label: 'Checklist',
          icon: ListChecks,
          toggle: true,
          active: Boolean(editor?.isActive('taskList')),
          disabled: !editor,
          action: () => editor?.chain().focus().toggleTaskList().run(),
        },
        {
          id: 'blockquote',
          label: 'Blockquote',
          icon: Quote,
          toggle: true,
          active: Boolean(editor?.isActive('blockquote')),
          disabled: !editor,
          action: () => editor?.chain().focus().toggleBlockquote().run(),
        },
      ],
    },
    {
      id: 'indent',
      buttons: [
        {
          id: 'outdent',
          label: 'Decrease indent',
          icon: Outdent,
          toggle: false,
          active: false,
          disabled: !listType || !editor?.can().liftListItem(listType),
          action: () => listType && editor?.chain().focus().liftListItem(listType).run(),
        },
        {
          id: 'indent',
          label: 'Increase indent',
          icon: Indent,
          toggle: false,
          active: false,
          disabled: !listType || !editor?.can().sinkListItem(listType),
          action: () => listType && editor?.chain().focus().sinkListItem(listType).run(),
        },
      ],
    },
  ];
});
</script>

<template>
  <div
    role="toolbar"
    aria-label="Formatting toolbar"
    class="shrink-0 border-b overflow-x-auto no-scrollbar px-2 py-1 lg:px-4 lg:py-1.5 flex items-center lg:justify-center gap-0.5 flex-nowrap"
    style="
      background-color: var(--surface);
      border-color: var(--border-subtle);
    "
  >
    <template v-for="(group, groupIndex) in toolbarGroups" :key="group.id">
      <span
        v-if="groupIndex > 0"
        class="h-4 w-px mx-1 shrink-0"
        style="background-color: var(--border-subtle);"
        aria-hidden="true"
      />

      <div class="flex items-center gap-0.5 shrink-0">
        <button
          v-for="item in group.buttons"
          :key="item.id"
          type="button"
          class="btn-tactile ghost-control min-w-[44px] min-h-[44px] lg:min-w-[32px] lg:min-h-[32px] flex items-center justify-center shrink-0 disabled:opacity-35"
          :style="{
            borderRadius: 'var(--radius-control)',
            backgroundColor: item.active ? 'var(--accent-soft)' : undefined,
            color: item.active ? 'var(--accent)' : undefined,
          }"
          :disabled="item.disabled"
          :aria-label="item.label"
          :aria-pressed="item.toggle ? item.active : undefined"
          :title="item.label"
          @mousedown.prevent
          @click="item.action"
        >
          <component :is="item.icon" :size="15" aria-hidden="true" />
        </button>
      </div>
    </template>
  </div>
</template>
