<script setup>
import { FolderKanban, Keyboard, Menu, Moon, Sun, X } from 'lucide-vue-next';

defineProps({
  sectionLabel: {
    type: String,
    default: 'All Notes',
  },
  isDark: {
    type: Boolean,
    required: true,
  },
  isSidebarOpen: {
    type: Boolean,
    default: false,
  },
});

const emit = defineEmits(['toggle-sidebar', 'toggle-theme', 'open-shortcuts']);
</script>

<template>
  <header
    class="sticky top-0 z-50 flex items-center justify-between h-[60px] px-4 sm:px-6 border-b"
    :style="{
      backgroundColor: isSidebarOpen ? 'var(--canvas)' : 'var(--surface)',
      borderColor: isSidebarOpen ? 'transparent' : 'var(--border-subtle)',
      color: 'var(--text-primary)',
    }"
  >
    <div class="flex items-center gap-2.5 sm:gap-3 min-w-0">
      <span
        class="w-9 h-9 flex items-center justify-center shrink-0"
        style="
          background-color: var(--accent-soft);
          color: var(--accent);
          border-radius: var(--radius-control);
        "
        aria-hidden="true"
      >
        <FolderKanban :size="18" />
      </span>

      <div class="flex items-center gap-2.5 min-w-0">
        <h1 class="text-base font-semibold tracking-tight leading-tight truncate m-0">
          SUDU File Manager
        </h1>
        <span class="hidden sm:inline text-xs font-mono" style="color: var(--text-muted);" aria-hidden="true">
          /
        </span>
        <span class="hidden sm:inline text-sm truncate" style="color: var(--text-secondary);">
          {{ sectionLabel }}
        </span>
      </div>
    </div>

    <div class="flex items-center gap-1.5 shrink-0">
      <div class="hidden lg:flex items-center gap-0.5 shrink-0">
        <button
          type="button"
          class="btn-tactile ghost-control min-w-[44px] min-h-[44px] flex items-center justify-center"
          style="border-radius: var(--radius-control);"
          aria-label="Keyboard shortcuts"
          title="Keyboard shortcuts (?)"
          @click="emit('open-shortcuts')"
        >
          <Keyboard :size="18" aria-hidden="true" />
        </button>

        <button
          type="button"
          class="btn-tactile ghost-control min-w-[44px] min-h-[44px] flex items-center justify-center"
          style="border-radius: var(--radius-control);"
          :aria-label="isDark ? 'Switch to light theme' : 'Switch to dark theme'"
          title="Toggle theme (Alt+T)"
          @click="emit('toggle-theme')"
        >
          <Sun v-if="isDark" :size="18" aria-hidden="true" />
          <Moon v-else :size="18" aria-hidden="true" />
        </button>
      </div>

      <button
        type="button"
        class="btn-tactile ghost-control lg:hidden min-w-[44px] min-h-[44px] -mr-2 flex items-center justify-center"
        style="border-radius: var(--radius-control);"
        aria-controls="mobile-navigation-panel"
        :aria-expanded="isSidebarOpen"
        :aria-label="isSidebarOpen ? 'Close navigation' : 'Open navigation'"
        @click="emit('toggle-sidebar')"
      >
        <span class="relative w-5 h-5 flex items-center justify-center" aria-hidden="true">
          <Menu
            :size="20"
            class="menu-icon-swap absolute"
            :class="isSidebarOpen ? 'opacity-0 rotate-90 scale-75' : 'opacity-100 rotate-0 scale-100'"
          />
          <X
            :size="20"
            class="menu-icon-swap absolute"
            :class="isSidebarOpen ? 'opacity-100 rotate-0 scale-100' : 'opacity-0 -rotate-90 scale-75'"
          />
        </span>
      </button>
    </div>
  </header>
</template>
