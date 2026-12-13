const CACHE_NAME = 'metrizfab-cache-v12';
const CACHE_PREFIXES = ['metrifab-cache-', 'metrizfab-cache-'];

// Minimum core files required to boot offline
const PRECACHE_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './logo.png'
];

// 1. Install Event - Safe caching (will not fail if an optional file is missing)
self.addEventListener('install', event => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => {
      return Promise.allSettled(
        PRECACHE_ASSETS.map(url =>
          fetch(url).then(response => {
            if (response.ok) return cache.put(url, response);
          }).catch(() => console.log('[SW] Cache skipped for:', url))
        )
      );
    })
  );
});

// 2. Activate Event - Clean up only old MetrizFab caches (leave other apps untouched)
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(cacheNames =>
      Promise.all(
        cacheNames.map(cacheName => {
          const isOwnCache = CACHE_PREFIXES.some(p => cacheName.startsWith(p));
          if (isOwnCache && cacheName !== CACHE_NAME) {
            return caches.delete(cacheName);
          }
        })
      )
    ).then(() => self.clients.claim())
  );
});

// 3. Fetch Event - Network-First for HTML navigations, Cache-First for static assets
self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;

  // Always try network first for page loads so updates appear immediately
  if (event.request.mode === 'navigate') {
    event.respondWith(
      fetch(event.request)
        .then(networkResponse => {
          if (networkResponse && networkResponse.status === 200) {
            const copy = networkResponse.clone();
            caches.open(CACHE_NAME).then(cache => cache.put('./index.html', copy));
          }
          return networkResponse;
        })
        .catch(() => caches.match('./index.html'))
    );
    return;
  }

  // Cache-first for images, icons, manifest, etc.
  event.respondWith(
    caches.match(event.request).then(cachedResponse => {
      if (cachedResponse) return cachedResponse;

      return fetch(event.request).then(networkResponse => {
        if (!networkResponse || networkResponse.status !== 200 || networkResponse.type !== 'basic') {
          return networkResponse;
        }
        const copy = networkResponse.clone();
        caches.open(CACHE_NAME).then(cache => cache.put(event.request, copy));
        return networkResponse;
      });
    })
  );
});