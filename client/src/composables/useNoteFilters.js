import { computed, onScopeDispose, ref, watch } from 'vue';
import { NOTE_CATEGORIES, VIEW_MODES } from '../constants/notes.js';

const VIEW_MODE_STORAGE_KEY = 'sudu_view_mode';
const SEARCH_DEBOUNCE_MS = 250;
const MS_PER_DAY = 86400000;

const DATE_RANGE_SENTENCES = {
  today: 'No notes updated today.',
  week: 'No notes updated in the past 7 days.',
  month: 'No notes updated in the past 30 days.',
};

const DATE_RANGE_FRAGMENTS = {
  today: 'updated today',
  week: 'past 7 days',
  month: 'past 30 days',
};

function toCleanLabels(values) {
  if (!Array.isArray(values)) {
    return [];
  }
  return values.map((item) => (typeof item === 'string' ? item.trim() : '')).filter(Boolean);
}

function normalizeFilterSet(values) {
  return new Set(toCleanLabels(values).map((label) => label.toLowerCase()));
}

export function matchesDateRange(isoDate, range, nowMs = Date.now()) {
  if (!range || range === 'all') {
    return true;
  }
  const timestamp = isoDate ? Date.parse(isoDate) : NaN;
  if (Number.isNaN(timestamp)) {
    return false;
  }
  if (range === 'today') {
    const today = new Date(nowMs);
    const startOfDay = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime();
    return timestamp >= startOfDay;
  }
  if (range === 'week') {
    return timestamp >= nowMs - 7 * MS_PER_DAY;
  }
  if (range === 'month') {
    return timestamp >= nowMs - 30 * MS_PER_DAY;
  }
  return true;
}

export function filterNotesByClientCriteria(notes, criteria = {}) {
  const list = Array.isArray(notes) ? notes : [];
  const categorySet = normalizeFilterSet(criteria.categories);
  const tagSet = normalizeFilterSet(criteria.tags);
  const dateRange = criteria.dateRange || 'all';
  const nowMs = typeof criteria.nowMs === 'number' ? criteria.nowMs : Date.now();

  return list.filter((note) => {
    if (categorySet.size > 0) {
      const noteCategory = typeof note.category === 'string' ? note.category.trim().toLowerCase() : '';
      if (!categorySet.has(noteCategory)) {
        return false;
      }
    }
    if (tagSet.size > 0) {
      const noteTags = Array.isArray(note.tags) ? note.tags : [];
      const hasMatchingTag = noteTags.some((tag) => tagSet.has(String(tag).trim().toLowerCase()));
      if (!hasMatchingTag) {
        return false;
      }
    }
    return matchesDateRange(note.updatedAt, dateRange, nowMs);
  });
}

export function extractAvailableTags(notes, selectedTags = []) {
  const list = Array.isArray(notes) ? notes : [];
  const uniqueByLower = new Map();
  for (const note of list) {
    for (const tag of toCleanLabels(note?.tags)) {
      if (!uniqueByLower.has(tag.toLowerCase())) {
        uniqueByLower.set(tag.toLowerCase(), tag);
      }
    }
  }
  for (const selected of toCleanLabels(selectedTags)) {
    if (!uniqueByLower.has(selected.toLowerCase())) {
      uniqueByLower.set(selected.toLowerCase(), selected);
    }
  }
  return Array.from(uniqueByLower.values()).sort((first, second) => first.localeCompare(second));
}

export function extractAvailableCategories(notes, selectedCategories = [], defaults = NOTE_CATEGORIES) {
  const uniqueByLower = new Map();
  for (const baseCategory of defaults) {
    uniqueByLower.set(baseCategory.toLowerCase(), baseCategory);
  }
  const list = Array.isArray(notes) ? notes : [];
  for (const note of list) {
    const trimmed = typeof note.category === 'string' ? note.category.trim() : '';
    if (trimmed && !uniqueByLower.has(trimmed.toLowerCase())) {
      uniqueByLower.set(trimmed.toLowerCase(), trimmed);
    }
  }
  for (const selected of toCleanLabels(selectedCategories)) {
    if (!uniqueByLower.has(selected.toLowerCase())) {
      uniqueByLower.set(selected.toLowerCase(), selected);
    }
  }
  return Array.from(uniqueByLower.values());
}

export function describeActiveFilters({ categories = [], tags = [], dateRange = 'all' } = {}) {
  const cleanCategories = toCleanLabels(categories);
  const cleanTags = toCleanLabels(tags);
  const dateFragment = dateRange && dateRange !== 'all' ? DATE_RANGE_FRAGMENTS[dateRange] : null;

  if (cleanCategories.length === 0 && cleanTags.length === 0) {
    return DATE_RANGE_SENTENCES[dateRange] || 'No notes match your active filters.';
  }
  if (cleanTags.length === 0 && !dateFragment) {
    return `No notes in ${cleanCategories.join(', ')}.`;
  }
  if (cleanCategories.length === 0 && !dateFragment) {
    return `No notes tagged ${cleanTags.map((tag) => `#${tag}`).join(', ')}.`;
  }

  const parts = [...cleanCategories, ...cleanTags.map((tag) => `#${tag}`)];
  if (dateFragment) {
    parts.push(dateFragment);
  }
  return `No notes match ${parts.join(', ')}.`;
}

function isSameCalendarDay(firstDate, secondDate) {
  return (
    firstDate.getFullYear() === secondDate.getFullYear()
    && firstDate.getMonth() === secondDate.getMonth()
    && firstDate.getDate() === secondDate.getDate()
  );
}

function formatRecentDuration(diffMs) {
  if (diffMs < 60000) {
    return 'Just now';
  }
  if (diffMs < 3600000) {
    return `${Math.floor(diffMs / 60000)}m ago`;
  }
  return `${Math.floor(diffMs / 3600000)}h ago`;
}

export function formatNoteDate(isoDate, nowMs = Date.now()) {
  const timestamp = isoDate ? Date.parse(isoDate) : NaN;
  if (Number.isNaN(timestamp)) {
    return '';
  }
  const date = new Date(timestamp);
  const nowDate = new Date(nowMs);
  const diffMs = nowMs - timestamp;
  if (diffMs > -60000 && isSameCalendarDay(date, nowDate)) {
    return formatRecentDuration(Math.max(0, diffMs));
  }
  const yesterday = new Date(nowDate.getFullYear(), nowDate.getMonth(), nowDate.getDate() - 1);
  if (isSameCalendarDay(date, yesterday)) {
    return 'Yesterday';
  }
  const options =
    date.getFullYear() === nowDate.getFullYear()
      ? { month: 'short', day: 'numeric' }
      : { month: 'short', day: 'numeric', year: 'numeric' };
  return new Intl.DateTimeFormat('en-US', options).format(date);
}

function readStoredViewMode(storage) {
  if (!storage) {
    return VIEW_MODES.GRID;
  }
  try {
    return storage.getItem(VIEW_MODE_STORAGE_KEY) === VIEW_MODES.LIST
      ? VIEW_MODES.LIST
      : VIEW_MODES.GRID;
  } catch {
    return VIEW_MODES.GRID;
  }
}

export function useNoteFilters(notesRef, { onQueryChange, storage } = {}) {
  const resolvedStorage =
    storage !== undefined
      ? storage
      : typeof window !== 'undefined'
        ? window.localStorage
        : null;

  const viewMode = ref(readStoredViewMode(resolvedStorage));
  const searchQuery = ref('');
  const debouncedQuery = ref('');
  const selectedCategories = ref([]);
  const selectedTags = ref([]);
  const selectedDateRange = ref('all');
  const sortBy = ref('updated_desc');

  let debounceTimer = null;

  watch(searchQuery, (nextQuery) => {
    clearTimeout(debounceTimer);
    if (!nextQuery.trim()) {
      debouncedQuery.value = '';
      return;
    }
    debounceTimer = setTimeout(() => {
      debouncedQuery.value = nextQuery.trim();
    }, SEARCH_DEBOUNCE_MS);
  });

  watch([debouncedQuery, sortBy], ([nextQuery], [prevQuery]) => {
    onQueryChange?.({ queryChanged: nextQuery !== prevQuery });
  });

  onScopeDispose(() => {
    clearTimeout(debounceTimer);
  });

  function setViewMode(mode) {
    const nextMode = mode === VIEW_MODES.LIST ? VIEW_MODES.LIST : VIEW_MODES.GRID;
    viewMode.value = nextMode;
    try {
      resolvedStorage?.setItem(VIEW_MODE_STORAGE_KEY, nextMode);
    } catch {
      // ignore storage quota errors
    }
  }

  function clearSearch() {
    clearTimeout(debounceTimer);
    searchQuery.value = '';
    debouncedQuery.value = '';
  }

  function clearOnlyFilters() {
    selectedCategories.value = [];
    selectedTags.value = [];
    selectedDateRange.value = 'all';
  }

  const availableTags = computed(() => extractAvailableTags(notesRef.value, selectedTags.value));
  const availableCategories = computed(() =>
    extractAvailableCategories(notesRef.value, selectedCategories.value)
  );
  const filteredNotes = computed(() =>
    filterNotesByClientCriteria(notesRef.value, {
      categories: selectedCategories.value,
      tags: selectedTags.value,
      dateRange: selectedDateRange.value,
    })
  );

  return {
    viewMode,
    searchQuery,
    debouncedQuery,
    selectedCategories,
    selectedTags,
    selectedDateRange,
    sortBy,
    filteredNotes,
    availableTags,
    availableCategories,
    setViewMode,
    clearSearch,
    clearOnlyFilters,
  };
}
