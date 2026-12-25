import { describe, expect, it, vi } from 'vitest';
import { createNoteDropTarget } from './useNoteDropTarget.js';
import { DRAG_NOTES_MIME } from '../utils/dragPreview.js';

function createDropEvent(noteIds, types = [DRAG_NOTES_MIME]) {
  const preventDefault = vi.fn();
  const dataTransfer = {
    types,
    dropEffect: 'none',
    getData(type) {
      if (type === DRAG_NOTES_MIME && noteIds.length > 0) {
        return JSON.stringify(noteIds);
      }
      if (type === 'text/plain') {
        return noteIds[0] || '';
      }
      return '';
    },
  };
  return { preventDefault, dataTransfer };
}

describe('createNoteDropTarget', () => {
  it('tracks nested dragenter depth, rejects plain-text drags, and clears highlight on global dragend', () => {
    const listeners = new Map();
    const originalWindow = globalThis.window;
    globalThis.window = {
      addEventListener: vi.fn((type, fn) => listeners.set(type, fn)),
      removeEventListener: vi.fn((type) => listeners.delete(type)),
    };

    try {
      const onDropNotes = vi.fn();
      const target = createNoteDropTarget(onDropNotes);

      target.onDragEnter(createDropEvent([], ['Files']));
      expect(target.isDragOver.value).toBe(false);

      target.onDragEnter(createDropEvent(['plain'], ['text/plain']));
      expect(target.isDragOver.value).toBe(false);

      const enterEvt = createDropEvent(['n1']);
      target.onDragEnter(enterEvt);
      target.onDragEnter(enterEvt);
      expect(enterEvt.preventDefault).toHaveBeenCalledTimes(2);
      expect(target.isDragOver.value).toBe(true);

      target.onDragLeave();
      expect(target.isDragOver.value).toBe(true);

      target.onDragLeave();
      expect(target.isDragOver.value).toBe(false);

      // Simulate drag cancelled via Escape while hovering (global window dragend).
      target.onDragEnter(createDropEvent(['n1']));
      expect(target.isDragOver.value).toBe(true);
      listeners.get('dragend')?.();
      expect(target.isDragOver.value).toBe(false);

      target.onDragEnter(createDropEvent(['n1', 'n2']));
      const overEvt = createDropEvent(['n1', 'n2']);
      target.onDragOver(overEvt);
      expect(overEvt.dataTransfer.dropEffect).toBe('move');

      const dropEvt = createDropEvent(['n1', 'n2']);
      target.onDrop(dropEvt);
      expect(target.isDragOver.value).toBe(false);
      expect(onDropNotes).toHaveBeenCalledWith(['n1', 'n2']);
    } finally {
      globalThis.window = originalWindow;
    }
  });
});
