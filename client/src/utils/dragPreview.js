export const DRAG_NOTES_MIME = 'application/x-sudu-notes';

const DEFAULT_COLORS = {
  surface: '#131518',
  surfaceElevated: '#1a1d21',
  surfaceHover: '#21252a',
  accent: '#10b981',
  accentOn: '#042419',
  textPrimary: '#f4f4f5',
  borderStrong: 'rgba(255, 255, 255, 0.16)',
};

const STACK_LAYERS = [
  { minCount: 3, transform: 'translate(8px, 8px) rotate(2.5deg)', opacity: '0.72' },
  { minCount: 2, transform: 'translate(4px, 4px) rotate(1.2deg)', opacity: '0.88' },
];

function deduplicateIds(rawIds) {
  const unique = [];
  const seen = new Set();
  for (const rawId of rawIds) {
    if (typeof rawId !== 'string') {
      continue;
    }
    const clean = rawId.trim();
    if (clean && !seen.has(clean)) {
      seen.add(clean);
      unique.push(clean);
    }
  }
  return unique;
}

export function resolveDraggedNoteIds(noteId, selectedIds = []) {
  const cleanId = typeof noteId === 'string' ? noteId.trim() : '';
  if (!cleanId) {
    return [];
  }
  const cleanSelected = deduplicateIds(Array.isArray(selectedIds) ? selectedIds : []);
  if (cleanSelected.length > 1 && cleanSelected.includes(cleanId)) {
    return [cleanId, ...cleanSelected.filter((id) => id !== cleanId)];
  }
  return [cleanId];
}

export function writeDraggedNotes(dataTransfer, noteIds) {
  const cleanIds = deduplicateIds(Array.isArray(noteIds) ? noteIds : []);
  if (!dataTransfer || cleanIds.length === 0) {
    return;
  }
  dataTransfer.setData(DRAG_NOTES_MIME, JSON.stringify(cleanIds));
  dataTransfer.setData('text/plain', cleanIds[0]);
  dataTransfer.effectAllowed = 'move';
}

export function readDraggedNoteIds(dataTransfer) {
  if (!dataTransfer) {
    return [];
  }
  try {
    const rawList = dataTransfer.getData(DRAG_NOTES_MIME);
    if (rawList) {
      const parsed = JSON.parse(rawList);
      const cleanIds = deduplicateIds(Array.isArray(parsed) ? parsed : []);
      if (cleanIds.length > 0) {
        return cleanIds;
      }
    }
  } catch {
    // Fall back to text/plain when MIME payload cannot be parsed.
  }
  const single = dataTransfer.getData('text/plain');
  return deduplicateIds([single]);
}

export function isNoteDragEvent(event) {
  const types = event?.dataTransfer?.types;
  if (!types || types.length === 0) {
    return false;
  }
  return Array.from(types).includes(DRAG_NOTES_MIME);
}

function readDragThemeColors(doc) {
  const getComputed = doc?.defaultView?.getComputedStyle || globalThis.getComputedStyle;
  if (typeof getComputed !== 'function' || !doc?.documentElement) {
    return DEFAULT_COLORS;
  }
  const styles = getComputed(doc.documentElement);
  const pick = (name, fallback) => styles.getPropertyValue(name).trim() || fallback;
  return {
    surface: pick('--surface', DEFAULT_COLORS.surface),
    surfaceElevated: pick('--surface-elevated', DEFAULT_COLORS.surfaceElevated),
    surfaceHover: pick('--surface-hover', DEFAULT_COLORS.surfaceHover),
    accent: pick('--accent', DEFAULT_COLORS.accent),
    accentOn: pick('--accent-on', DEFAULT_COLORS.accentOn),
    textPrimary: pick('--text-primary', DEFAULT_COLORS.textPrimary),
    borderStrong: pick('--border-strong', DEFAULT_COLORS.borderStrong),
  };
}

function createSkeletonBar(doc, widthPercent, backgroundColor) {
  const bar = doc.createElement('div');
  bar.style.cssText = `height:5px;width:${widthPercent};border-radius:3px;background:${backgroundColor};`;
  return bar;
}

export function attachMiniCardDragImage(
  dataTransfer,
  { title, count = 1, doc = globalThis.document } = {}
) {
  if (!dataTransfer?.setDragImage || !doc?.body) {
    return null;
  }
  const colors = readDragThemeColors(doc);
  const wrapper = doc.createElement('div');
  wrapper.style.cssText =
    'position:fixed;top:-9999px;left:-9999px;pointer-events:none;'
    + 'box-sizing:border-box;width:216px;height:152px;padding:16px 22px 24px 18px;';

  const stage = doc.createElement('div');
  stage.style.cssText = 'position:relative;width:176px;height:112px;';

  for (const layer of STACK_LAYERS) {
    if (count >= layer.minCount) {
      const cardBack = doc.createElement('div');
      cardBack.style.cssText =
        `position:absolute;inset:0;border-radius:10px;background:${colors.surfaceElevated};`
        + `border:1px solid ${colors.borderStrong};transform:${layer.transform};opacity:${layer.opacity};`;
      stage.appendChild(cardBack);
    }
  }

  const front = doc.createElement('div');
  front.style.cssText =
    `position:relative;width:100%;height:100%;box-sizing:border-box;padding:16px;`
    + `border-radius:10px;background:${colors.surface};border:1.5px solid ${colors.accent};`
    + `box-shadow:0 12px 24px rgba(0,0,0,0.42);transform:rotate(-2.5deg);`
    + `display:flex;flex-direction:column;justify-content:flex-start;gap:7px;`;

  const titleEl = doc.createElement('div');
  titleEl.textContent = (typeof title === 'string' && title.trim()) || 'Untitled note';
  titleEl.style.cssText =
    `font-size:13.5px;font-weight:600;line-height:1.25;margin-bottom:4px;color:${colors.textPrimary};`
    + `white-space:nowrap;overflow:hidden;text-overflow:ellipsis;`;
  front.appendChild(titleEl);
  front.appendChild(createSkeletonBar(doc, '74%', colors.surfaceHover));
  front.appendChild(createSkeletonBar(doc, '48%', colors.surfaceHover));

  if (count > 1) {
    const badge = doc.createElement('div');
    badge.textContent = String(count);
    badge.style.cssText =
      `position:absolute;top:-8px;right:-8px;min-width:20px;height:20px;padding:0 5px;`
      + `border-radius:9999px;background:${colors.accent};color:${colors.accentOn};`
      + `font-size:11px;font-weight:700;display:flex;align-items:center;justify-content:center;`;
    front.appendChild(badge);
  }

  stage.appendChild(front);
  wrapper.appendChild(stage);
  doc.body.appendChild(wrapper);
  dataTransfer.setDragImage(wrapper, 106, 72);

  setTimeout(() => {
    wrapper.remove();
  }, 0);
  return wrapper;
}
