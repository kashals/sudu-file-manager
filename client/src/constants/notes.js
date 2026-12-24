export const NOTE_CATEGORIES = Object.freeze([
  'Personal',
  'Work',
  'Study',
  'Ideas',
  'Reference',
]);

export const NOTE_SORT_OPTIONS = Object.freeze([
  { value: 'updated_desc', label: 'Last updated' },
  { value: 'updated_asc', label: 'Oldest updated' },
  { value: 'created_desc', label: 'Newest created' },
  { value: 'title_asc', label: 'Title A-Z' },
]);

export const DATE_FILTER_OPTIONS = Object.freeze([
  { value: 'all', label: 'Any time' },
  { value: 'today', label: 'Today' },
  { value: 'week', label: 'Past 7 days' },
  { value: 'month', label: 'Past 30 days' },
]);

export const VIEW_MODES = Object.freeze({
  GRID: 'grid',
  LIST: 'list',
});
