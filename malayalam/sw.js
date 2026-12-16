
const CACHE_NAME = "vidhwaan-aividhya-malayalam-images-v1";

const IMAGE_EXTENSIONS = /\.(png|jpg|jpeg|webp|gif|svg|ico|avif)(\?.*)?$/i;

self.addEventListener("install", (event) => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) =>
      Promise.all(
        cacheNames
          .filter(
            (cacheName) =>
              cacheName.startsWith("vidhwaan-aividhya-malayalam-") &&
              cacheName !== CACHE_NAME
          )
          .map((cacheName) => caches.delete(cacheName))
      )
    ).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;

  if (request.method !== "GET") {
    return;
  }

  const url = new URL(request.url);

  if (url.origin !== self.location.origin) {
    return;
  }

  if (IMAGE_EXTENSIONS.test(url.pathname)) {
    event.respondWith(
      caches.open(CACHE_NAME).then(async (cache) => {
        const cachedResponse = await cache.match(request);

        if (cachedResponse) {
          return cachedResponse;
        }

        const networkResponse = await fetch(request);

        if (networkResponse && networkResponse.ok) {
          await cache.put(request, networkResponse.clone());
        }

        return networkResponse;
      })
    );

    return;
  }

  event.respondWith(
    fetch(request, {
      cache: "no-store"
    })
  );
});
