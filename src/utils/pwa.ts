import { useEffect, useState } from 'react';

let swReadyGlobal = false;
const listeners = new Set<() => void>();

function notifyListeners() {
  listeners.forEach((fn) => fn());
}

export function registerStepNoteServiceWorker(): void {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) {
    return;
  }

  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('/sw.js')
      .then(() => navigator.serviceWorker.ready)
      .then(() => {
        swReadyGlobal = true;
        notifyListeners();
      })
      .catch((err) => {
        console.warn('Service Worker 註冊略過:', err);
      });
  });
}

export function usePwaOfflineStatus(): { isOnline: boolean; swReady: boolean } {
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [swReady, setSwReady] = useState<boolean>(() => swReadyGlobal);

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    const handleSwChange = () => setSwReady(swReadyGlobal);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    listeners.add(handleSwChange);

    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.ready
        .then(() => {
          swReadyGlobal = true;
          setSwReady(true);
        })
        .catch(() => {});
    }

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      listeners.delete(handleSwChange);
    };
  }, []);

  return { isOnline, swReady };
}
