import { getCurrentScope, onScopeDispose, readonly, ref } from 'vue';

const DESKTOP_MEDIA_QUERY = '(min-width: 1024px)';

function readInitialDesktop() {
  if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    return window.matchMedia(DESKTOP_MEDIA_QUERY).matches;
  }
  return true;
}

const isDesktopState = ref(readInitialDesktop());
let mediaQueryList = null;
let listenerCount = 0;

function handleBreakpointChange(event) {
  isDesktopState.value = Boolean(event.matches);
}

export function useIsDesktop() {
  if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    if (!mediaQueryList) {
      mediaQueryList = window.matchMedia(DESKTOP_MEDIA_QUERY);
    }
    isDesktopState.value = mediaQueryList.matches;
    if (listenerCount === 0 && typeof mediaQueryList.addEventListener === 'function') {
      mediaQueryList.addEventListener('change', handleBreakpointChange);
    }
    if (getCurrentScope()) {
      listenerCount += 1;
      onScopeDispose(() => {
        listenerCount = Math.max(0, listenerCount - 1);
        if (listenerCount === 0 && mediaQueryList?.removeEventListener) {
          mediaQueryList.removeEventListener('change', handleBreakpointChange);
          mediaQueryList = null;
        }
      });
    }
  }
  return readonly(isDesktopState);
}
