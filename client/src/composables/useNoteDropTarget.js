import { getCurrentScope, onScopeDispose, readonly, ref } from 'vue';
import { isNoteDragEvent, readDraggedNoteIds } from '../utils/dragPreview.js';

export function createNoteDropTarget(onDropNotes) {
  const isDragOver = ref(false);
  let dragEnterDepth = 0;
  let windowDragEndAttached = false;

  function detachWindowDragEnd() {
    if (windowDragEndAttached && typeof window !== 'undefined') {
      window.removeEventListener?.('dragend', resetDragState);
      windowDragEndAttached = false;
    }
  }

  function resetDragState() {
    dragEnterDepth = 0;
    isDragOver.value = false;
    detachWindowDragEnd();
  }

  function attachWindowDragEnd() {
    if (!windowDragEndAttached && typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
      window.addEventListener('dragend', resetDragState);
      windowDragEndAttached = true;
    }
  }

  function onDragEnter(event) {
    if (!isNoteDragEvent(event)) {
      return;
    }
    event.preventDefault();
    dragEnterDepth += 1;
    isDragOver.value = true;
    attachWindowDragEnd();
  }

  function onDragOver(event) {
    if (!isNoteDragEvent(event)) {
      return;
    }
    event.preventDefault();
    if (event.dataTransfer) {
      event.dataTransfer.dropEffect = 'move';
    }
  }

  function onDragLeave() {
    dragEnterDepth = Math.max(0, dragEnterDepth - 1);
    if (dragEnterDepth === 0) {
      resetDragState();
    }
  }

  function onDrop(event) {
    event.preventDefault();
    resetDragState();
    const noteIds = readDraggedNoteIds(event.dataTransfer);
    if (noteIds.length > 0) {
      onDropNotes?.(noteIds);
    }
  }

  if (getCurrentScope()) {
    onScopeDispose(resetDragState);
  }

  return {
    isDragOver: readonly(isDragOver),
    onDragEnter,
    onDragOver,
    onDragLeave,
    onDragEnd: resetDragState,
    onDrop,
    resetDragState,
  };
}
