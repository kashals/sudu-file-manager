import { AUTO_DERIVED_TITLE_MAX_LENGTH } from '../constants/notes.js';

const BLOCK_HTML_PATTERN =
  /(?:<\/(?:p|h[1-6]|ul|ol|li|blockquote|div)>|<(?:p|h[1-6]|ul|ol|li|blockquote|div|br)(?:\s[^>]*)?\/?>)/i;

const NAMED_ENTITY_MAP = {
  nbsp: ' ',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
};

function decodeNumericEntity(rawCode, radix) {
  const codePoint = Number.parseInt(rawCode, radix);
  if (Number.isNaN(codePoint) || codePoint < 0 || codePoint > 0x10ffff) {
    return '';
  }
  return String.fromCodePoint(codePoint);
}

// Decode &amp; last so double-escaped text like &amp;lt; stays literal &lt;.
function decodeHtmlEntities(text) {
  return text
    .replace(/&(nbsp|lt|gt|quot|apos);/gi, (_, name) => NAMED_ENTITY_MAP[name.toLowerCase()] || ' ')
    .replace(/&#(\d+);/g, (_, dec) => decodeNumericEntity(dec, 10))
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => decodeNumericEntity(hex, 16))
    .replace(/&amp;/gi, '&');
}

export function isHtmlContent(raw) {
  return typeof raw === 'string' && BLOCK_HTML_PATTERN.test(raw);
}

export function escapeHtml(text) {
  if (typeof text !== 'string') {
    return '';
  }
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function toEditorContent(raw) {
  if (typeof raw !== 'string' || !raw.trim()) {
    return '';
  }
  if (isHtmlContent(raw)) {
    return raw;
  }
  return raw
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((line) => `<p>${escapeHtml(line)}</p>`)
    .join('');
}

export function extractPlainText(raw) {
  if (typeof raw !== 'string' || !raw) {
    return '';
  }
  if (!isHtmlContent(raw)) {
    return raw.replace(/\r\n/g, '\n');
  }
  // Cases: empty string, plain text, nested lists, <br> breaks, encoded entities.
  const withLineBreaks = raw
    .replace(/\r\n/g, '\n')
    .replace(/<br(?:\s[^>]*)?\/?>/gi, '\n')
    .replace(/(<\/(?:p|div|h[1-6]|li|blockquote)>)\s*<(?:ul|ol)(?:\s[^>]*)?>/gi, '\n')
    .replace(/<(?:ul|ol)(?:\s[^>]*)?>/gi, '\n')
    .replace(/<\/(?:p|div|h[1-6]|li|blockquote)>/gi, '\n');
  const withoutTags = withLineBreaks.replace(/<[^>]*>/g, '');
  return decodeHtmlEntities(withoutTags)
    .replace(/\u00a0/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function deriveTitleFromPlainText(plainText, maxLength = AUTO_DERIVED_TITLE_MAX_LENGTH) {
  if (typeof plainText !== 'string' || !plainText) {
    return '';
  }
  const firstLine = plainText
    .split('\n')
    .map((line) => line.trim())
    .find(Boolean);
  if (!firstLine) {
    return '';
  }
  if (firstLine.length <= maxLength) {
    return firstLine;
  }
  const candidate = firstLine.slice(0, maxLength);
  if (!/\s/.test(firstLine[maxLength])) {
    const lastSpace = candidate.lastIndexOf(' ');
    if (lastSpace >= Math.floor(maxLength * 0.5)) {
      return candidate.slice(0, lastSpace).trim();
    }
  }
  return candidate.trim();
}

export function countWordsAndCharsFromPlainText(plainText) {
  const trimmed = typeof plainText === 'string' ? plainText.trim() : '';
  if (!trimmed) {
    return { words: 0, chars: 0 };
  }
  const words = trimmed.split(/\s+/).filter(Boolean).length;
  const chars = trimmed.replace(/\n/g, '').length;
  return { words, chars };
}

export function isEmptyRichContent(raw) {
  return extractPlainText(raw).trim().length === 0;
}

export function normalizeStoredContent(raw) {
  if (typeof raw !== 'string' || isEmptyRichContent(raw)) {
    return '';
  }
  return raw;
}

export function deriveTitleFromBody(rawContent, maxLength = AUTO_DERIVED_TITLE_MAX_LENGTH) {
  return deriveTitleFromPlainText(extractPlainText(rawContent), maxLength);
}

export function resolveNoteTitle(explicitTitle, rawContent, maxLength = AUTO_DERIVED_TITLE_MAX_LENGTH) {
  const trimmedExplicit = typeof explicitTitle === 'string' ? explicitTitle.trim() : '';
  if (trimmedExplicit) {
    return trimmedExplicit;
  }
  return deriveTitleFromBody(rawContent, maxLength);
}

export function countWordsAndChars(rawContent) {
  return countWordsAndCharsFromPlainText(extractPlainText(rawContent));
}

export function getCardPreviewText(rawContent, noteTitle = '') {
  const lines = extractPlainText(rawContent)
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);
  if (lines.length === 0) {
    return '';
  }
  const trimmedTitle = typeof noteTitle === 'string' ? noteTitle.trim() : '';
  if (trimmedTitle && lines[0] === trimmedTitle) {
    return lines.slice(1).join(' ');
  }
  if (
    trimmedTitle
    && lines[0].startsWith(trimmedTitle)
    && trimmedTitle === deriveTitleFromPlainText(lines[0], AUTO_DERIVED_TITLE_MAX_LENGTH)
  ) {
    const remainder = lines[0].slice(trimmedTitle.length).trim();
    return [remainder, ...lines.slice(1)].filter(Boolean).join(' ');
  }
  return lines.join(' ');
}
