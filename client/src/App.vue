<script setup>
import { ref } from 'vue';
import AppShell from './components/layout/AppShell.vue';
import ToastStack from './components/ui/ToastStack.vue';
import ShortcutsModal from './components/ui/ShortcutsModal.vue';
import { useTheme } from './composables/useTheme.js';
import { useToast } from './composables/useToast.js';
import { useKeyboardShortcuts } from './composables/useKeyboardShortcuts.js';

const { isDark, toggleTheme } = useTheme();
const { showToast } = useToast();

const isSidebarOpen = ref(false);
const isShortcutsOpen = ref(false);

function handleToggleTheme() {
  const darkNow = toggleTheme();
  showToast(darkNow ? 'Dark theme enabled' : 'Light theme enabled');
}

function handleEscape() {
  if (isShortcutsOpen.value) {
    isShortcutsOpen.value = false;
    return true;
  }
  if (isSidebarOpen.value) {
    isSidebarOpen.value = false;
    return true;
  }
  return false;
}

useKeyboardShortcuts({
  onEscape: handleEscape,
  onToggleTheme: handleToggleTheme,
  onToggleShortcuts: () => {
    isShortcutsOpen.value = !isShortcutsOpen.value;
  },
});
</script>

<template>
  <AppShell
    v-model:is-sidebar-open="isSidebarOpen"
    section-label="All Notes"
    :is-dark="isDark"
    @toggle-theme="handleToggleTheme"
    @open-shortcuts="isShortcutsOpen = true"
  >
    <template #sidebar>
      <div class="flex flex-col gap-3">
        <p class="text-xs font-mono uppercase tracking-wider m-0" style="color: var(--text-tertiary);">
          Workspace
        </p>
      </div>
    </template>

    <div class="max-w-5xl mx-auto">
      <div class="pb-5 border-b" style="border-color: var(--border-subtle);">
        <h2 class="text-xl font-semibold tracking-tight m-0">All Notes</h2>
        <p class="mt-1 text-sm mb-0" style="color: var(--text-secondary);">
          Organize text notes across folders, categories, and tags.
        </p>
      </div>
    </div>
  </AppShell>

  <ShortcutsModal :is-open="isShortcutsOpen" @close="isShortcutsOpen = false" />
  <ToastStack />
</template>
