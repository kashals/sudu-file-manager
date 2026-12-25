<script setup>
import { Keyboard, Menu, Moon, Sun, X } from 'lucide-vue-next';

defineProps({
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
    class="sticky top-0 z-50 flex items-center justify-between h-[60px] px-4 sm:px-6 border-b transition-[border-color] duration-150"
    :style="{
      backgroundColor: isSidebarOpen ? 'var(--canvas)' : 'var(--surface)',
      borderColor: isSidebarOpen ? 'transparent' : 'var(--border-subtle)',
      color: 'var(--text-primary)',
    }"
  >
    <h1 class="flex items-center gap-2.5 m-0 min-w-0">
      <img
        src="/brand/sudu-ai-logo.svg"
        alt="SuDu AI"
        width="105"
        height="25"
        class="brand-wordmark hidden sm:block h-[25px] w-auto object-contain shrink-0"
      />
      <span
        class="hidden sm:block h-4 w-px shrink-0"
        style="background-color: var(--border-subtle);"
        aria-hidden="true"
      />
      <span
        class="hidden sm:inline text-[13.5px] font-medium truncate"
        style="color: var(--text-tertiary);"
      >
        File Manager
      </span>

      <img
        src="/brand/sudu-ai-logo-mobile.svg"
        alt="SuDu AI"
        width="41"
        height="28"
        class="sm:hidden h-[28px] w-auto object-contain shrink-0"
      />
      <span class="sm:hidden text-[15px] font-semibold leading-tight truncate">
        File Manager
      </span>
    </h1>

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
