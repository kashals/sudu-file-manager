export const FOLDER_NAME_MAX_LENGTH = 40;
export const DEFAULT_FOLDER_COLOR = '#10b981';
export const FOLDER_COLOR_PATTERN = /^#[0-9a-fA-F]{6}$/;

export const SYSTEM_VIEWS = Object.freeze({
  ALL: 'all',
  UNASSIGNED: 'unassigned',
  ARCHIVED: 'archived',
  FOLDER: 'folder',
});

export const FOLDER_COLOR_OPTIONS = Object.freeze([
  { label: 'Emerald', value: '#10b981' },
  { label: 'Sky', value: '#0ea5e9' },
  { label: 'Blue', value: '#3b82f6' },
  { label: 'Indigo', value: '#6366f1' },
  { label: 'Amber', value: '#f59e0b' },
  { label: 'Orange', value: '#f97316' },
  { label: 'Rose', value: '#f43f5e' },
  { label: 'Teal', value: '#14b8a6' },
]);
