import { useCallback, useEffect, useRef, useState } from 'react';

const MIN_UPDATE_CHECK_INTERVAL_MS = 5 * 60 * 1000;

export function usePwaUpdate() {
  const [hasUpdate, setHasUpdate] = useState(false);
  const [isChecking, setIsChecking] = useState(false);

  const registrationRef = useRef<ServiceWorkerRegistration | null>(null);
  const reloadingRef = useRef(false);
  const lastCheckAtRef = useRef(0);

  useEffect(() => {
    if (!import.meta.env.PROD || typeof window === 'undefined' || !('serviceWorker' in navigator)) {
      return;
    }

    let cancelled = false;
    let cleanupRegistrationListeners: (() => void) | undefined;

    const handleControllerChange = () => {
      if (reloadingRef.current) return;
      reloadingRef.current = true;
      window.location.reload();
    };

    navigator.serviceWorker.addEventListener('controllerchange', handleControllerChange);

    navigator.serviceWorker
      .register('./sw.js', { updateViaCache: 'none' })
      .then((reg) => {
        if (cancelled) return;
        registrationRef.current = reg;
        lastCheckAtRef.current = Date.now();

        if (reg.waiting) {
          setHasUpdate(true);
        }

        const trackInstallingWorker = (worker: ServiceWorker | null) => {
          if (!worker) return;
          worker.addEventListener('statechange', () => {
            if (worker.state === 'installed' && navigator.serviceWorker.controller) {
              setHasUpdate(true);
            }
          });
        };

        if (reg.installing) {
          trackInstallingWorker(reg.installing);
        }

        const handleUpdateFound = () => {
          trackInstallingWorker(reg.installing);
        };

        reg.addEventListener('updatefound', handleUpdateFound);
        cleanupRegistrationListeners = () => {
          reg.removeEventListener('updatefound', handleUpdateFound);
        };
      })
      .catch(() => {
        // Ignore registration failures in unsupported/private contexts
      });

    const handleVisibilityChange = () => {
      if (document.visibilityState !== 'visible') return;
      const reg = registrationRef.current;
      if (!reg) return;
      const now = Date.now();
      if (now - lastCheckAtRef.current < MIN_UPDATE_CHECK_INTERVAL_MS) return;
      lastCheckAtRef.current = now;
      reg.update().catch(() => {});
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      cancelled = true;
      cleanupRegistrationListeners?.();
      navigator.serviceWorker.removeEventListener('controllerchange', handleControllerChange);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, []);

  const applyUpdate = useCallback(() => {
    const waiting = registrationRef.current?.waiting;
    if (waiting) {
      waiting.postMessage({ type: 'SKIP_WAITING' });
      return;
    }
    window.location.reload();
  }, []);

  const checkForUpdate = useCallback(async (): Promise<boolean> => {
    const reg = registrationRef.current;
    if (!reg) return false;
    setIsChecking(true);
    lastCheckAtRef.current = Date.now();
    try {
      await reg.update();
      if (reg.waiting) {
        setHasUpdate(true);
        return true;
      }
      return false;
    } catch {
      return false;
    } finally {
      setIsChecking(false);
    }
  }, []);

  return {
    hasUpdate,
    isChecking,
    checkForUpdate,
    applyUpdate,
  };
}
