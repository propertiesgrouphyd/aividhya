
"use strict";

const CACHE_NAME = "vidhwaan-aividhya-kannada-images-v1";

/*
 * ==========================================
 * VIDHWAAN AIVIDHYA — KANNADA SERVICE WORKER
 * ==========================================
 *
 * ONLY IMAGES ARE CACHED.
 *
 * NOT CACHED:
 *   - index.html
 *   - app.js
 *   - main.css
 *   - manifest.json
 *   - favicon
 *   - lesson .dat files
 *   - JSON
 *   - JavaScript
 *   - CSS
 *   - fonts
 *   - API responses
 *   - any other application/resource files
 */


/*
 * ==========================================
 * IMAGE CHECK
 * ==========================================
 */

function isImageRequest(request) {
  if (request.method !== "GET") {
    return false;
  }

  const url = new URL(request.url);

  return /\.(png|jpe?g|webp|gif|svg|ico|avif)$/i.test(
    url.pathname
  );
}


/*
 * ==========================================
 * INSTALL
 * ==========================================
 */

self.addEventListener("install", event => {
  event.waitUntil(
    self.skipWaiting()
  );
});


/*
 * ==========================================
 * ACTIVATE
 * ==========================================
 *
 * Remove only previous Kannada AIVidhya
 * service-worker caches.
 *
 * Do not delete caches belonging to
 * other Vidhwaan applications.
 */

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys()
      .then(keys => {
        const oldKannadaCaches = keys.filter(key =>
          key.startsWith("vidhwaan-aividhya-kannada-") &&
          key !== CACHE_NAME
        );

        return Promise.all(
          oldKannadaCaches.map(key => caches.delete(key))
        );
      })
      .then(() => self.clients.claim())
  );
});


/*
 * ==========================================
 * FETCH
 * ==========================================
 *
 * IMAGES:
 *   Cache first.
 *
 * EVERYTHING ELSE:
 *   Network only.
 */

self.addEventListener("fetch", event => {
  const request = event.request;

  if (request.method !== "GET") {
    return;
  }

  /*
   * ========================================
   * IMAGES — CACHE FIRST
   * ========================================
   */

  if (isImageRequest(request)) {
    event.respondWith(
      caches.match(request)
        .then(cachedResponse => {
          if (cachedResponse) {
            return cachedResponse;
          }

          return fetch(request, {
            cache: "no-store"
          })
            .then(response => {
              if (
                !response ||
                response.status !== 200 ||
                response.type === "opaque"
              ) {
                return response;
              }

              const responseToCache = response.clone();

              caches.open(CACHE_NAME)
                .then(cache => {
                  cache.put(
                    request,
                    responseToCache
                  );
                })
                .catch(() => {
                  /*
                   * Image caching failure
                   * must not break the request.
                   */
                });

              return response;
            });
        })
    );

    return;
  }


  /*
   * ========================================
   * EVERYTHING ELSE — NETWORK ONLY
   * ========================================
   *
   * NEVER CACHE:
   *
   *   index.html
   *   app.js
   *   main.css
   *   manifest.json
   *   .dat lesson files
   *   JSON
   *   fonts
   *   APIs
   *   any other resource
   */

  event.respondWith(
    fetch(request, {
      cache: "no-store"
    })
  );
});
