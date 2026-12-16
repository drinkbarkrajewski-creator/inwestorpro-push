import { useEffect, useState } from 'react';
import { registerSW } from 'virtual:pwa-register';

export type ServiceWorkerOfflineState = 'registering' | 'ready' | 'unsupported' | 'error';

let currentSwState: ServiceWorkerOfflineState =
  typeof navigator !== 'undefined' && 'serviceWorker' in navigator
    ? navigator.serviceWorker.controller
      ? 'ready'
      : 'registering'
    : 'unsupported';

const listeners = new Set<(state: ServiceWorkerOfflineState) => void>();
let initialized = false;

function setSwState(next: ServiceWorkerOfflineState) {
  currentSwState = next;
  listeners.forEach((cb) => cb(next));
}

export function initPWAOfflineSupport() {
  if (initialized || typeof window === 'undefined') return;
  initialized = true;

  if (!('serviceWorker' in navigator)) {
    setSwState('unsupported');
    return;
  }

  try {
    const updateSW = registerSW({
      immediate: true,
      onOfflineReady() {
        setSwState('ready');
      },
      onNeedRefresh() {
        // autoUpdate skips waiting cleanly; refresh active controller silently
        void updateSW(true);
      },
      onRegisteredSW(_swUrl, registration) {
        if (registration) {
          if (registration.active || navigator.serviceWorker.controller) {
            setSwState('ready');
          }
          const installing = registration.installing || registration.waiting;
          if (installing) {
            installing.addEventListener('statechange', () => {
              if (installing.state === 'activated') {
                setSwState('ready');
              }
            });
          }
          // Check for updates periodically while online
          window.setInterval(() => {
            if (navigator.onLine) {
              void registration.update().catch(() => {});
            }
          }, 60 * 60 * 1000);
        }
      },
      onRegisterError() {
        setSwState('error');
      },
    });

    // Fallback: verify existing active registration (e.g., returning offline visits)
    navigator.serviceWorker.ready
      .then(() => {
        setSwState('ready');
      })
      .catch(() => {});
  } catch {
    setSwState('error');
  }
}

export function useServiceWorkerStatus() {
  const [swState, setState] = useState<ServiceWorkerOfflineState>(currentSwState);

  useEffect(() => {
    listeners.add(setState);
    if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
      if (navigator.serviceWorker.controller) {
        setSwState('ready');
      }
    }
    return () => {
      listeners.delete(setState);
    };
  }, []);

  return swState;
}
