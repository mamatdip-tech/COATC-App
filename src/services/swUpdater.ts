// Automatic Service Worker registration, update detection, and loop-safe activation
// Ensures desktop and mobile Chrome always receive the latest COATC release without Ctrl+Shift+R.

const SW_URL = '/sw.js';
const UPDATE_INTERVAL_MS = 10 * 60 * 1000; // Check every 10 minutes while tab stays open
const RELOAD_GUARD_KEY = 'coatc_sw_last_reload';
const ACTIVE_VERSION_KEY = 'coatc_sw_active_version';
const RELOAD_COOLDOWN_MS = 15_000;

let initialized = false;
let reloadScheduled = false;

function triggerSafeReload(reason: string): void {
  if (reloadScheduled) return;

  try {
    const lastReloadRaw = sessionStorage.getItem(RELOAD_GUARD_KEY);
    const lastReloadAt = lastReloadRaw ? Number(lastReloadRaw) : 0;
    if (Number.isFinite(lastReloadAt) && Date.now() - lastReloadAt < RELOAD_COOLDOWN_MS) {
      return;
    }
    sessionStorage.setItem(RELOAD_GUARD_KEY, String(Date.now()));
  } catch {
    // sessionStorage may be blocked in strict privacy modes; still guard in memory via reloadScheduled
  }

  reloadScheduled = true;
  console.info(`[COATC] Applying updated app version (${reason}).`);
  window.location.reload();
}

function activateWaitingWorker(worker: ServiceWorker | null): void {
  if (!worker) return;
  try {
    worker.postMessage({ type: 'SKIP_WAITING' });
  } catch {
    // ignore if worker is already terminating
  }
}

export function registerCOATCServiceWorker(): void {
  if (initialized) return;
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return;
  if (!window.location.protocol.startsWith('http')) return;

  initialized = true;

  // Distinguish first-ever install from an upgrade over an existing controller
  const hadControllerAtBoot = Boolean(navigator.serviceWorker.controller);

  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadControllerAtBoot) return;
    triggerSafeReload('controllerchange');
  });

  navigator.serviceWorker.addEventListener('message', (event: MessageEvent) => {
    const data = event.data as { type?: string; version?: string } | undefined;
    if (!data || data.type !== 'COATC_SW_UPDATED' || !data.version) return;

    try {
      const previousVersion = sessionStorage.getItem(ACTIVE_VERSION_KEY);
      sessionStorage.setItem(ACTIVE_VERSION_KEY, data.version);
      if (
        previousVersion &&
        previousVersion !== data.version &&
        !data.version.includes('__COATC_')
      ) {
        triggerSafeReload(`version ${data.version}`);
      }
    } catch {
      // ignore storage errors
    }
  });

  const startRegistration = () => {
    navigator.serviceWorker
      .register(SW_URL, {
        scope: '/',
        updateViaCache: 'none', // Always bypass browser HTTP cache when checking sw.js
      })
      .then((registration) => {
        // Activate any already-waiting updated worker immediately
        if (registration.waiting) {
          activateWaitingWorker(registration.waiting);
        }

        // Listen for newly fetched updates during this session
        registration.addEventListener('updatefound', () => {
          const installing = registration.installing;
          if (!installing) return;

          installing.addEventListener('statechange', () => {
            if (installing.state === 'installed' && navigator.serviceWorker.controller) {
              activateWaitingWorker(installing);
            }
          });
        });

        const checkForUpdates = () => {
          registration.update().catch(() => {
            // Non-fatal (e.g. temporarily offline on mobile)
          });
        };

        // Check immediately on boot
        checkForUpdates();

        // Check whenever mobile Chrome brings the tab/PWA back to foreground
        document.addEventListener('visibilitychange', () => {
          if (document.visibilityState === 'visible') {
            checkForUpdates();
          }
        });

        // Check when connectivity returns
        window.addEventListener('online', checkForUpdates);

        // Lightweight periodic check while tab remains open
        window.setInterval(checkForUpdates, UPDATE_INTERVAL_MS);
      })
      .catch((err) => {
        console.debug('ServiceWorker registration skipped or failed:', err);
      });
  };

  if (document.readyState === 'complete') {
    startRegistration();
  } else {
    window.addEventListener('load', startRegistration, { once: true });
  }
}
