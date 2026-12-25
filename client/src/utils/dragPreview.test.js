import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  DRAG_NOTES_MIME,
  attachMiniCardDragImage,
  isNoteDragEvent,
  readDraggedNoteIds,
  resolveDraggedNoteIds,
  writeDraggedNotes,
} from './dragPreview.js';

function createMockTransfer() {
  const store = new Map();
  return {
    effectAllowed: 'none',
    setDragImage: vi.fn(),
    setData(type, value) {
      store.set(type, String(value));
    },
    getData(type) {
      return store.get(type) || '';
    },
    get types() {
      return Array.from(store.keys());
    },
  };
}

function createFakeDocument() {
  function makeNode(tag) {
    return {
      tagName: tag.toUpperCase(),
      children: [],
      textContent: '',
      style: { cssText: '' },
      appendChild(child) {
        this.children.push(child);
      },
      remove: vi.fn(),
    };
  }
  return {
    documentElement: {},
    body: {
      children: [],
      appendChild(child) {
        this.children.push(child);
      },
    },
    createElement: makeNode,
  };
}

describe('dragPreview utilities', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('resolves single vs multi-selected dragged note IDs keeping grabbed note first', () => {
    expect(resolveDraggedNoteIds('n2', ['n1', 'n2', 'n3'])).toEqual(['n2', 'n1', 'n3']);
    expect(resolveDraggedNoteIds('n4', ['n1', 'n2'])).toEqual(['n4']);
    expect(resolveDraggedNoteIds('n1', ['n1'])).toEqual(['n1']);
    expect(resolveDraggedNoteIds('', ['n1'])).toEqual([]);
  });

  it('writes and parses MIME note lists with fallback to text/plain', () => {
    const dt = createMockTransfer();
    writeDraggedNotes(dt, ['n2', 'n1', 'n2']);

    expect(dt.effectAllowed).toBe('move');
    expect(dt.getData('text/plain')).toBe('n2');
    expect(readDraggedNoteIds(dt)).toEqual(['n2', 'n1']);
    expect(isNoteDragEvent({ dataTransfer: dt })).toBe(true);

    const corruptDt = createMockTransfer();
    corruptDt.setData(DRAG_NOTES_MIME, '{not-json');
    corruptDt.setData('text/plain', 'fallback-id');
    expect(readDraggedNoteIds(corruptDt)).toEqual(['fallback-id']);
    expect(isNoteDragEvent({ dataTransfer: { types: ['Files'] } })).toBe(false);
    expect(isNoteDragEvent({ dataTransfer: { types: ['text/plain'] } })).toBe(false);
    expect(isNoteDragEvent({ dataTransfer: { types: [] } })).toBe(false);
  });

  it('creates single and stacked mini-card drag images and cleans up after drag bitmap capture', () => {
    const doc = createFakeDocument();
    const dtSingle = createMockTransfer();
    const singleWrapper = attachMiniCardDragImage(dtSingle, {
      title: 'Meeting Spec',
      count: 1,
      doc,
    });
    expect(dtSingle.setDragImage).toHaveBeenCalledWith(singleWrapper, 106, 72);
    expect(singleWrapper.children[0].style.cssText).toContain('width:176px;height:112px;');
    expect(singleWrapper.children[0].children).toHaveLength(1);
    const singleFront = singleWrapper.children[0].children[0];
    expect(singleFront.children).toHaveLength(3);
    expect(singleFront.children[0].textContent).toBe('Meeting Spec');

    const dtStack = createMockTransfer();
    const stackWrapper = attachMiniCardDragImage(dtStack, {
      title: 'Multi First',
      count: 3,
      doc,
    });
    expect(stackWrapper.children[0].children).toHaveLength(3);
    const stackFront = stackWrapper.children[0].children[2];
    expect(stackFront.children[3].textContent).toBe('3');

    vi.runAllTimers();
    expect(singleWrapper.remove).toHaveBeenCalledTimes(1);
    expect(stackWrapper.remove).toHaveBeenCalledTimes(1);
  });
});
