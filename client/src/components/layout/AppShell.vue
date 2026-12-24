<script setup>
import { onMounted, onUnmounted } from 'vue';
import { Keyboard, Moon, Sun } from 'lucide-vue-next';
import AppHeader from './AppHeader.vue';
import { useBodyScrollLock } from '../../composables/useDialogFocus.js';

const props = defineProps({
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

const emit = defineEmits(['update:isSidebarOpen', 'toggle-theme', 'open-shortcuts']);

useBodyScrollLock(() => props.isSidebarOpen);

let desktopMediaQuery = null;

function closeSidebar() {
  emit('update:isSidebarOpen', false);
}

function toggleSidebar() {
  emit('update:isSidebarOpen', !props.isSidebarOpen);
}

function handleOpenShortcutsFromMenu() {
  closeSidebar();
  emit('open-shortcuts');
}

function handleDesktopBreakpoint(event) {
  if (event.matches && props.isSidebarOpen) {
    closeSidebar();
  }
}

onMounted(() => {
  if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    desktopMediaQuery = window.matchMedia('(min-width: 1024px)');
    desktopMediaQuery.addEventListener('change', handleDesktopBreakpoint);
  }
});

onUnmounted(() => {
  desktopMediaQuery?.removeEventListener('change', handleDesktopBreakpoint);
});
</script>

<template>
  <div class="min-h-screen flex flex-col" style="background-color: var(--canvas); color: var(--text-primary);">
    <AppHeader
      :section-label="sectionLabel"
      :is-dark="isDark"
      :is-sidebar-open="isSidebarOpen"
      @toggle-sidebar="toggleSidebar"
      @toggle-theme="emit('toggle-theme')"
      @open-shortcuts="emit('open-shortcuts')"
    />

    <div class="flex-1 flex min-w-0">
      <aside
        class="hidden lg:flex lg:flex-col w-[260px] shrink-0 border-r p-4"
        style="background-color: var(--canvas); border-color: var(--border-subtle);"
        aria-label="Workspace navigation"
      >
        <slot name="sidebar" />
      </aside>

      <Teleport to="body">
        <Transition name="mobile-menu">
          <div
            v-if="isSidebarOpen"
            id="mobile-navigation-panel"
            class="lg:hidden fixed inset-0 pt-[60px] z-40 flex flex-col"
            style="background-color: var(--canvas); color: var(--text-primary);"
            role="region"
            aria-label="Workspace navigation"
          >
            <nav
              class="flex-1 overflow-y-auto px-5 py-6 flex flex-col gap-6"
              aria-label="Mobile workspace navigation"
            >
              <slot name="sidebar" />
            </nav>

            <div class="shrink-0 px-4 pb-4 pt-2 flex items-center justify-end gap-1">
              <button
                type="button"
                class="btn-tactile ghost-control min-w-[44px] min-h-[44px] flex items-center justify-center"
                style="border-radius: var(--radius-control);"
                aria-label="Keyboard shortcuts"
                title="Keyboard shortcuts (?)"
                @click="handleOpenShortcutsFromMenu"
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
          </div>
        </Transition>
      </Teleport>

      <main class="flex-1 min-w-0 p-4 sm:p-6 lg:p-8" :inert="isSidebarOpen">
        <slot />
      </main>
    </div>
  </div>
</template>
