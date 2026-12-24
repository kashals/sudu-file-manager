<script setup>
import { FolderKanban } from 'lucide-vue-next';
</script>

<template>
  <div class="min-h-screen flex flex-col" style="background-color: var(--canvas); color: var(--text-primary);">
    <header
      class="flex items-center justify-between px-4 sm:px-6 h-16 border-b"
      style="background-color: var(--surface); border-color: var(--border-subtle);"
    >
      <div class="flex items-center gap-3">
        <span
          class="w-9 h-9 flex items-center justify-center"
          style="
            background-color: var(--accent-soft);
            color: var(--accent);
            border-radius: var(--radius-control);
          "
          aria-hidden="true"
        >
          <FolderKanban :size="18" />
        </span>
        <h1 class="text-base font-semibold tracking-tight leading-tight">SUDU File Manager</h1>
      </div>
    </header>

    <main class="flex-1" />
  </div>
</template>
