import React, { createContext, ReactNode, useContext, useEffect, useMemo, useState } from 'react';

const NON_TEXT_INPUT_TYPES = new Set([
  'checkbox',
  'radio',
  'button',
  'submit',
  'reset',
  'file',
  'range',
  'color',
  'hidden',
]);

const isEditableElement = (el: EventTarget | null): el is HTMLElement => {
  if (!(el instanceof HTMLElement)) return false;
  if (el.isContentEditable) return true;
  if (el.tagName === 'TEXTAREA' || el.tagName === 'SELECT') return true;
  if (el.tagName === 'INPUT') {
    const type = (el as HTMLInputElement).type?.toLowerCase() ?? 'text';
    return !NON_TEXT_INPUT_TYPES.has(type);
  }
  return false;
};

const detectStandalonePwa = (): boolean => {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    Boolean((window.navigator as Navigator & { standalone?: boolean }).standalone)
  );
};

interface ViewportDimensions {
  width: number;
  height: number;
  layoutHeight: number;
  isKeyboardOpen: boolean;
}

export interface ViewportContextType {
  width: number;
  height: number;
  layoutHeight: number;
  isPortraitMode: boolean;
  isCompactScreen: boolean;
  isPortraitOrCompact: boolean;
  isShortLandscape: boolean;
  isSoftKeyboardOpen: boolean;
  isStandalonePwa: boolean;
}

const ViewportContext = createContext<ViewportContextType | undefined>(undefined);

function readViewportDimensions(): ViewportDimensions {
  if (typeof window === 'undefined') {
    return { width: 1280, height: 800, layoutHeight: 800, isKeyboardOpen: false };
  }
  const innerH = window.innerHeight;
  const vv = window.visualViewport;
  const vvH = vv?.height ?? innerH;
  const layoutHeight = Math.round(Math.max(innerH, vvH));
  const isKeyboardOpen = innerH - vvH > 120;
  const width = Math.round(vv?.width ?? window.innerWidth);
  const height = Math.round(isKeyboardOpen ? vvH : layoutHeight);
  return { width, height, layoutHeight, isKeyboardOpen };
}

export const ViewportProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [isStandalonePwa, setIsStandalonePwa] = useState<boolean>(detectStandalonePwa);
  const [dims, setDims] = useState<ViewportDimensions>(readViewportDimensions);

  useEffect(() => {
    document.documentElement.classList.add('overflow-hidden');
    document.body.classList.add('overflow-hidden');

    const standaloneMedia =
      typeof window.matchMedia === 'function'
        ? window.matchMedia('(display-mode: standalone)')
        : null;
    const handleStandaloneChange = () => {
      setIsStandalonePwa(detectStandalonePwa());
    };
    standaloneMedia?.addEventListener?.('change', handleStandaloneChange);

    let rafId = 0;
    let shortSyncTimer: number | undefined;
    let longSyncTimer: number | undefined;
    let wasKeyboardOpen = false;
    let pendingScrollIntoView = false;

    const syncViewport = () => {
      const innerH = window.innerHeight;
      const vv = window.visualViewport;
      const vvH = vv?.height ?? innerH;
      const vvTop = vv?.offsetTop ?? 0;
      const keyboardOpen = innerH - vvH > 120;
      const nextWidth = Math.round(vv?.width ?? window.innerWidth);
      const nextLayoutHeight = Math.round(Math.max(innerH, vvH));
      const nextHeight = Math.round(keyboardOpen ? vvH : nextLayoutHeight);

      if (keyboardOpen && vvH > 0) {
        document.documentElement.style.setProperty('--app-height', `${Math.round(vvH)}px`);
        document.documentElement.style.setProperty(
          '--app-offset-top',
          `${Math.max(0, Math.round(vvTop))}px`
        );

        if (
          (!wasKeyboardOpen || pendingScrollIntoView) &&
          isEditableElement(document.activeElement)
        ) {
          const activeEl = document.activeElement;
          pendingScrollIntoView = false;
          window.requestAnimationFrame(() => {
            if (document.activeElement === activeEl) {
              activeEl.scrollIntoView({ block: 'nearest', inline: 'nearest' });
            }
          });
        }
      } else {
        document.documentElement.style.removeProperty('--app-height');
        document.documentElement.style.removeProperty('--app-offset-top');
        pendingScrollIntoView = false;
        if (window.scrollY !== 0 || window.scrollX !== 0) {
          window.scrollTo(0, 0);
        }
      }

      wasKeyboardOpen = keyboardOpen;

      if (nextWidth > 0 && nextHeight > 0) {
        setDims((prev) =>
          prev.width === nextWidth &&
          prev.height === nextHeight &&
          prev.layoutHeight === nextLayoutHeight &&
          prev.isKeyboardOpen === keyboardOpen
            ? prev
            : {
                width: nextWidth,
                height: nextHeight,
                layoutHeight: nextLayoutHeight,
                isKeyboardOpen: keyboardOpen,
              }
        );
      }
    };

    const syncViaRaf = () => {
      if (rafId) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = 0;
        syncViewport();
      });
    };

    const scheduleSync = () => {
      syncViaRaf();
      window.clearTimeout(shortSyncTimer);
      window.clearTimeout(longSyncTimer);
      // iOS/iPadOS keyboard animation finishes ~250-350ms after focus/resize events
      shortSyncTimer = window.setTimeout(syncViewport, 150);
      longSyncTimer = window.setTimeout(syncViewport, 350);
    };

    const handleFocusIn = (e: FocusEvent) => {
      if (!isEditableElement(e.target)) return;
      pendingScrollIntoView = true;
      scheduleSync();
    };

    const handleFocusOut = () => {
      scheduleSync();
    };

    syncViewport();
    const vv = window.visualViewport;
    vv?.addEventListener('resize', scheduleSync);
    vv?.addEventListener('scroll', syncViaRaf);
    window.addEventListener('focusin', handleFocusIn);
    window.addEventListener('focusout', handleFocusOut);
    window.addEventListener('resize', scheduleSync);
    window.addEventListener('orientationchange', scheduleSync);
    window.addEventListener('focus', scheduleSync);
    window.addEventListener('pageshow', scheduleSync);
    document.addEventListener('visibilitychange', scheduleSync);

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.clearTimeout(shortSyncTimer);
      window.clearTimeout(longSyncTimer);
      standaloneMedia?.removeEventListener?.('change', handleStandaloneChange);
      vv?.removeEventListener('resize', scheduleSync);
      vv?.removeEventListener('scroll', syncViaRaf);
      window.removeEventListener('focusin', handleFocusIn);
      window.removeEventListener('focusout', handleFocusOut);
      window.removeEventListener('resize', scheduleSync);
      window.removeEventListener('orientationchange', scheduleSync);
      window.removeEventListener('focus', scheduleSync);
      window.removeEventListener('pageshow', scheduleSync);
      document.removeEventListener('visibilitychange', scheduleSync);
      document.documentElement.classList.remove('overflow-hidden');
      document.body.classList.remove('overflow-hidden');
      document.documentElement.style.removeProperty('--app-height');
      document.documentElement.style.removeProperty('--app-offset-top');
    };
  }, []);

  const value = useMemo<ViewportContextType>(() => {
    const isPortraitMode = dims.layoutHeight > dims.width;
    const isCompactScreen = dims.width < 1024;
    const isPortraitOrCompact = isPortraitMode || isCompactScreen;
    const isShortLandscape = !isPortraitMode && dims.height <= 860;
    const isSoftKeyboardOpen =
      dims.isKeyboardOpen || dims.layoutHeight - dims.height > 120;

    return {
      width: dims.width,
      height: dims.height,
      layoutHeight: dims.layoutHeight,
      isPortraitMode,
      isCompactScreen,
      isPortraitOrCompact,
      isShortLandscape,
      isSoftKeyboardOpen,
      isStandalonePwa,
    };
  }, [dims, isStandalonePwa]);

  return <ViewportContext.Provider value={value}>{children}</ViewportContext.Provider>;
};

export const useViewport = (): ViewportContextType => {
  const ctx = useContext(ViewportContext);
  if (!ctx) {
    throw new Error('useViewport must be used within a ViewportProvider');
  }
  return ctx;
};
