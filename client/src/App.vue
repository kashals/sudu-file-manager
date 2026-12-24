<script setup>
import { ref, onMounted } from 'vue';
import { FolderKanban, RefreshCw } from 'lucide-vue-next';
import { checkHealth } from './services/api.js';

const status = ref('loading');
const statusDetail = ref('Checking API connection');

async function loadHealth() {
  status.value = 'loading';
  statusDetail.value = 'Checking API connection';
  try {
    const data = await checkHealth();
    status.value = 'ok';
    statusDetail.value = `API ready (${data.service || 'sudu-file-manager'})`;
  } catch (err) {
    status.value = 'error';
    statusDetail.value = err.message || 'Backend unreachable';
  }
}

onMounted(() => {
  loadHealth();
});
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
        <div>
          <h1 class="text-base font-semibold tracking-tight leading-tight">SUDU File Manager</h1>
          <p class="text-xs font-mono" style="color: var(--text-muted);">v2.0 Environment</p>
        </div>
      </div>

      <button
        type="button"
        class="inline-flex items-center gap-2 px-3 min-h-[44px] text-xs font-medium border transition-colors"
        style="
          background-color: var(--surface-elevated);
          border-color: var(--border-subtle);
          border-radius: var(--radius-control);
          color: var(--text-secondary);
        "
        :disabled="status === 'loading'"
        @click="loadHealth"
      >
        <span
          class="w-2 h-2 rounded-full shrink-0"
          :style="{
            backgroundColor:
              status === 'ok'
                ? 'var(--accent)'
                : status === 'error'
                  ? 'var(--danger)'
                  : 'var(--warning)',
          }"
          aria-hidden="true"
        />
        <span>{{ statusDetail }}</span>
        <RefreshCw :size="14" :class="{ 'animate-spin': status === 'loading' }" aria-hidden="true" />
      </button>
    </header>

    <main class="flex-1 flex items-center justify-center p-6">
      <section
        class="w-full max-w-lg p-6"
        style="
          background-color: var(--surface);
          border-radius: var(--radius-card);
          box-shadow: var(--shadow-card);
        "
      >
        <h2 class="text-lg font-semibold tracking-tight">Environment Initialized</h2>
        <p class="mt-2 text-sm leading-relaxed" style="color: var(--text-secondary);">
          Vue 3, Tailwind CSS v4 tokens, Axios workspace isolation, and Spring Boot health checks are wired. Ready for component-by-component implementation.
        </p>
      </section>
    </main>
  </div>
</template>
