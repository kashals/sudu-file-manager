import { PRESET_TAGS } from '../constants/notes.js';

const PRESET_TOKEN_MAP = new Map(
  PRESET_TAGS.map((entry) => [entry.label.toLowerCase(), entry.token])
);

export function getTagToken(tag) {
  if (typeof tag !== 'string') {
    return 'custom';
  }
  const normalized = tag.trim().toLowerCase();
  return PRESET_TOKEN_MAP.get(normalized) || 'custom';
}

export function getTagStyle(tag) {
  const token = getTagToken(tag);
  return {
    backgroundColor: `var(--tag-${token}-bg)`,
    color: `var(--tag-${token}-fg)`,
  };
}
