// COATC PWA Service Worker
// Permanent fix for stale HTML / Video Section caching across desktop & mobile Chrome.
// Security Directive: NEVER cache private/authenticated Firestore, Firebase, or API responses.

const CACHE_VERSION = '__COATC_BUILD_VERSION__';
const IS_DEV_SW = CACHE_VERSION.includes('__COATC_');
const CACHE_PREFIX = 'coatc-';
const HTML_CACHE = `${CACHE_PREFIX}html-${CACHE_VERSION}`;
const STATIC_CACHE = `${CACHE_PREFIX}static-${CACHE_VERSION}`;
const ACTIVE_CACHES = new Set([HTML_CACHE, STATIC_CACHE]);

// Matches Vite content-hashed production assets like /assets/index-Ab12Cd34.js
const HASHED_ASSET_PATTERN = /^\/assets\/.+-[A-Za-z0-9_-]{6,}\.(js|mjs|css)$/;
const MEDIA_ICON_PATTERN = /\.(svg|png|jpe?g|webp|gif|ico|woff2?|ttf)$/i;
const SCRIPT_STYLE_PATTERN = /\.(js|mjs|css)$/i;

function isBypassedRequest(request, url) {
  // Only handle same-origin GET requests
  if (request.method !== 'GET') return true;
  if (url.origin !== self.location.origin) return true;

  const p = url.pathname;
  // Never intercept service worker script, API routes, or Vite dev/source modules
  if (
    p === '/sw.js' ||
    p === '/service-worker.js' ||
    p.startsWith('/api/') ||
    p.startsWith('/@vite') ||
    p.startsWith('/@fs') ||
    p.startsWith('/@id') ||
    p.startsWith('/@react-refresh') ||
    p.startsWith('/src/') ||
    p.startsWith('/node_modules/')
  ) {
    return true;
  }

  return false;
}

function isHtmlNavigation(request, url) {
  if (request.mode === 'navigate') return true;
  const accept = request.headers.get('accept') || '';
  if (accept.includes('text/html')) return true;
  return url.pathname === '/' || url.pathname === '/index.html';
}

async function networkFirstHtml(request) {
  try {
    // Always bypass browser HTTP cache so users immediately get the latest index.html
    const freshResponse = await fetch(request.url, {
      cache: 'no-store',
      credentials: 'same-origin',
      headers: { Accept: 'text/html,application/xhtml+xml' },
    });

    if (
      !IS_DEV_SW &&
      freshResponse &&
      freshResponse.ok &&
      freshResponse.type === 'basic'
    ) {
      const cache = await caches.open(HTML_CACHE);
      await cache.put('/index.html', freshResponse.clone());
    }

    return freshResponse;
  } catch {
    // True offline fallback only
    const cached =
      (await caches.match('/index.html', { cacheName: HTML_CACHE })) ||
      (await caches.match('/index.html'));
    if (cached) return cached;
    return new Response(
      '<!doctype html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>COATC Offline</title></head><body style="font-family:sans-serif;padding:24px;text-align:center"><h2>You appear to be offline</h2><p>Please reconnect to load the latest version of COATC.</p></body></html>',
      { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } }
    );
  }
}

async function networkFirstResource(request, cacheName, expectedContentPrefix) {
  try {
    const freshResponse = await fetch(request, { cache: 'no-cache' });
    const contentType = (freshResponse.headers.get('content-type') || '').toLowerCase();
    const validType = !expectedContentPrefix || contentType.includes(expectedContentPrefix);

    if (!IS_DEV_SW && freshResponse && freshResponse.ok && freshResponse.type === 'basic' && validType) {
      const cache = await caches.open(cacheName);
      await cache.put(request, freshResponse.clone());
    }
    return freshResponse;
  } catch {
    const cached = await caches.match(request);
    if (cached) return cached;
    throw new Error('Network unavailable and asset not cached.');
  }
}

async function cacheFirstHashedAsset(request) {
  const cached = await caches.match(request, { cacheName: STATIC_CACHE });
  if (cached) return cached;

  const freshResponse = await fetch(request);
  const contentType = (freshResponse.headers.get('content-type') || '').toLowerCase();
  // Never cache an HTML fallback returned for a missing JS/CSS bundle during deploy skew
  const isNotHtml = !contentType.includes('text/html');

  if (freshResponse && freshResponse.ok && freshResponse.type === 'basic' && isNotHtml) {
    const cache = await caches.open(STATIC_CACHE);
    await cache.put(request, freshResponse.clone());
  }
  return freshResponse;
}

async function staleWhileRevalidate(request) {
  const cache = await caches.open(STATIC_CACHE);
  const cached = await cache.match(request);

  const networkPromise = fetch(request, { cache: 'no-cache' })
    .then((freshResponse) => {
      if (freshResponse && freshResponse.ok && freshResponse.type === 'basic') {
        cache.put(request, freshResponse.clone()).catch(() => {});
      }
      return freshResponse;
    })
    .catch(() => null);

  if (cached) {
    return cached;
  }

  const networkResponse = await networkPromise;
  if (networkResponse) return networkResponse;
  return new Response('', { status: 504, statusText: 'Offline' });
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      if (!IS_DEV_SW) {
        // Seed fresh offline fallback safely with cache:'no-store' (never copies stale HTTP cache)
        const [htmlRes, iconRes] = await Promise.allSettled([
          fetch('/index.html', { cache: 'no-store' }),
          fetch('/icon.svg', { cache: 'no-cache' }),
        ]);

        if (htmlRes.status === 'fulfilled' && htmlRes.value.ok) {
          const htmlCache = await caches.open(HTML_CACHE);
          await htmlCache.put('/index.html', htmlRes.value);
        }
        if (iconRes.status === 'fulfilled' && iconRes.value.ok) {
          const staticCache = await caches.open(STATIC_CACHE);
          await staticCache.put('/icon.svg', iconRes.value);
        }
      }
      // Immediately move new SW out of waiting state on desktop & mobile Chrome
      await self.skipWaiting();
    })()
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      // Safely remove only outdated COATC caches (preserves Firestore IndexedDB, Auth & localStorage)
      const cacheNames = await caches.keys();
      await Promise.all(
        cacheNames
          .filter((name) => name.startsWith(CACHE_PREFIX) && !ACTIVE_CACHES.has(name))
          .map((name) => caches.delete(name))
      );

      await self.clients.claim();

      // Notify all open tabs that a new Service Worker version is now active
      const windowClients = await self.clients.matchAll({
        type: 'window',
        includeUncontrolled: true,
      });
      for (const client of windowClients) {
        client.postMessage({
          type: 'COATC_SW_UPDATED',
          version: CACHE_VERSION,
        });
      }
    })()
  );
});

self.addEventListener('message', (event) => {
  if (!event.data || typeof event.data !== 'object') return;
  if (event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  } else if (event.data.type === 'GET_VERSION' && event.ports && event.ports[0]) {
    event.ports[0].postMessage({ version: CACHE_VERSION });
  }
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  let url;
  try {
    url = new URL(request.url);
  } catch {
    return;
  }

  if (isBypassedRequest(request, url)) {
    return;
  }

  // In dev mode (unversioned SW), always pass straight to network to avoid stale dev bundles
  if (IS_DEV_SW) {
    return;
  }

  // 1. HTML navigations: ALWAYS network-first with cache:'no-store'
  if (isHtmlNavigation(request, url)) {
    event.respondWith(networkFirstHtml(request));
    return;
  }

  // 2. Web App Manifest: network-first so icon/name/config updates propagate quickly
  if (url.pathname === '/manifest.json') {
    event.respondWith(networkFirstResource(request, STATIC_CACHE, 'json'));
    return;
  }

  // 3. Content-hashed Vite JS/CSS bundles: cache-first is immutable & safe per build version
  if (HASHED_ASSET_PATTERN.test(url.pathname)) {
    event.respondWith(cacheFirstHashedAsset(request));
    return;
  }

  // 4. Unhashed JS/CSS files: network-first so updates never get stuck in cache
  if (SCRIPT_STYLE_PATTERN.test(url.pathname)) {
    event.respondWith(networkFirstResource(request, STATIC_CACHE));
    return;
  }

  // 5. Same-origin images, icons & fonts: stale-while-revalidate
  if (MEDIA_ICON_PATTERN.test(url.pathname)) {
    event.respondWith(staleWhileRevalidate(request));
    return;
  }
});
