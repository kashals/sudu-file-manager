export const DEFAULT_NOTE_CATEGORY = 'Personal';
export const NOTE_TITLE_MAX_LENGTH = 200;
export const AUTO_DERIVED_TITLE_MAX_LENGTH = 60;
export const NOTE_CONTENT_MAX_LENGTH = 20000;
export const NOTE_CATEGORY_MAX_LENGTH = 40;
export const NOTE_MAX_TAGS = 8;
export const NOTE_TAG_MAX_LENGTH = 24;
export const NOTES_PER_PAGE = 12;

export const NOTE_CATEGORIES = Object.freeze([
  'Personal',
  'Work',
  'Study',
  'Ideas',
  'Reference',
]);

export const PRESET_TAGS = Object.freeze([
  { label: 'Important', token: 'important' },
  { label: 'Urgent', token: 'urgent' },
  { label: 'Review', token: 'review' },
  { label: 'In Progress', token: 'progress' },
  { label: 'Draft', token: 'draft' },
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
