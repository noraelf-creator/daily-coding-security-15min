const CACHE_NAME = 'cs15-v19';

const CORE_ASSETS = [
  './',
  './index.html',
  './styles.css',
  './app.js',
  './md.js',
  './manifest.webmanifest',
  './data/curriculum.json',
  './data/art-curriculum.json',
  './data/ai-curriculum.json',
  './data/cg-curriculum.json',
  './data/vc-curriculum.json',
  './data/tradeoffs-curriculum.json',
  './data/econ-curriculum.json',
  './data/foresight-curriculum.json',
  './data/aibiz-curriculum.json',
  './data/quants-curriculum.json',
  './data/securities-curriculum.json',
  './data/crypto-curriculum.json',
  './data/cedges-curriculum.json',
  './data/arb-curriculum.json',
  './data/deriv-curriculum.json',
  './icons/icon.svg',
];

// PNG icons are generated from icons/icon.svg by the maintainer.
// Cache them when present without failing installation if not yet generated.
const OPTIONAL_ICON_ASSETS = [
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon.png',
];

function isIconRequest(url) {
  const path = url.pathname;
  return path.includes('/icons/') || path.endsWith('/icon.svg');
}

async function networkFirst(request) {
  try {
    const response = await fetch(request);
    if (response && response.ok && response.type === 'basic') {
      const copy = response.clone();
      caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
    }
    return response;
  } catch {
    const cached = await caches.match(request);
    if (cached) return cached;
    if (request.mode === 'navigate') {
      const fallback = await caches.match('./index.html');
      if (fallback) return fallback;
    }
    return new Response('オフラインのため読み込めませんでした。', {
      status: 503,
      statusText: 'Service Unavailable',
      headers: { 'Content-Type': 'text/plain; charset=utf-8' },
    });
  }
}

async function cacheFirst(request) {
  const cached = await caches.match(request);
  if (cached) return cached;

  try {
    const response = await fetch(request);
    if (response && response.ok && response.type === 'basic') {
      const copy = response.clone();
      caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
    }
    return response;
  } catch {
    return new Response('オフラインのため読み込めませんでした。', {
      status: 503,
      statusText: 'Service Unavailable',
      headers: { 'Content-Type': 'text/plain; charset=utf-8' },
    });
  }
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(async (cache) => {
      await cache.addAll(CORE_ASSETS);
      await Promise.allSettled(
        OPTIONAL_ICON_ASSETS.map((url) => cache.add(url))
      );
    }).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      )
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (isIconRequest(url)) {
    event.respondWith(cacheFirst(request));
    return;
  }

  event.respondWith(networkFirst(request));
});
