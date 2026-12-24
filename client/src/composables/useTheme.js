import { readonly, ref } from 'vue';

const THEME_STORAGE_KEY = 'sudu_theme';
const isDark = ref(true);

function applyTheme(dark, doc = globalThis.document) {
  if (!doc || !doc.documentElement) {
    return;
  }
  doc.documentElement.classList.toggle('light', !dark);
}

export function initTheme(storage = globalThis.localStorage, doc = globalThis.document) {
  let saved = 'dark';
  if (storage) {
    try {
      const storedValue = storage.getItem(THEME_STORAGE_KEY);
      if (storedValue === 'light' || storedValue === 'dark') {
        saved = storedValue;
      }
    } catch {
      saved = 'dark';
    }
  }
  isDark.value = saved !== 'light';
  applyTheme(isDark.value, doc);
  return isDark.value;
}

export function toggleTheme(storage = globalThis.localStorage, doc = globalThis.document) {
  isDark.value = !isDark.value;
  const nextTheme = isDark.value ? 'dark' : 'light';
  if (storage) {
    try {
      storage.setItem(THEME_STORAGE_KEY, nextTheme);
    } catch {
      // ignore storage failure
    }
  }
  applyTheme(isDark.value, doc);
  return isDark.value;
}

export function useTheme() {
  return {
    isDark: readonly(isDark),
    initTheme,
    toggleTheme,
  };
}
