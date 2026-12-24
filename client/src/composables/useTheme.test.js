import { describe, expect, it } from 'vitest';
import { initTheme, toggleTheme, useTheme } from './useTheme.js';

function createMockDocument() {
  const classes = new Set();
  return {
    documentElement: {
      classList: {
        toggle(name, force) {
          if (force) {
            classes.add(name);
          } else {
            classes.delete(name);
          }
        },
        contains(name) {
          return classes.has(name);
        },
      },
    },
  };
}

function createMemoryStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem(key) {
      return map.has(key) ? map.get(key) : null;
    },
    setItem(key, value) {
      map.set(key, String(value));
    },
  };
}

describe('useTheme', () => {
  it('defaults to dark theme when storage has no saved preference', () => {
    const doc = createMockDocument();
    const storage = createMemoryStorage();
    const { isDark } = useTheme();

    const result = initTheme(storage, doc);

    expect(result).toBe(true);
    expect(isDark.value).toBe(true);
    expect(doc.documentElement.classList.contains('light')).toBe(false);
  });

  it('restores saved light preference and applies light class', () => {
    const doc = createMockDocument();
    const storage = createMemoryStorage({ sudu_theme: 'light' });
    const { isDark } = useTheme();

    const result = initTheme(storage, doc);

    expect(result).toBe(false);
    expect(isDark.value).toBe(false);
    expect(doc.documentElement.classList.contains('light')).toBe(true);
  });

  it('toggles between dark and light themes and persists choice', () => {
    const doc = createMockDocument();
    const storage = createMemoryStorage({ sudu_theme: 'dark' });
    initTheme(storage, doc);

    const afterFirstToggle = toggleTheme(storage, doc);
    expect(afterFirstToggle).toBe(false);
    expect(storage.getItem('sudu_theme')).toBe('light');
    expect(doc.documentElement.classList.contains('light')).toBe(true);

    const afterSecondToggle = toggleTheme(storage, doc);
    expect(afterSecondToggle).toBe(true);
    expect(storage.getItem('sudu_theme')).toBe('dark');
    expect(doc.documentElement.classList.contains('light')).toBe(false);
  });
});
