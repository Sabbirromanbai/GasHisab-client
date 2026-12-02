/* GasHisab service worker — deliberately conservative.
 *
 * Purpose: PWA installability + a friendly offline page. It caches ONLY
 * static brand assets (app icons, logo, the offline page itself).
 * It NEVER caches:
 *   - /api/*            (business data must always be live)
 *   - navigations       (HTML is network-only; offline -> /offline.html)
 *   - auth/session data (nothing credential-shaped is ever stored)
 * Bump VERSION to invalidate the static cache on future releases.
 */
const VERSION = "gashisab-sw-v1"
const STATIC_CACHE = `${VERSION}-static`

const PRECACHE = [
  "/offline.html",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/icons/icon-maskable-512.png",
  "/icons/apple-touch-icon.png",
  "/gashisab-logo.jpg",
]

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(STATIC_CACHE)
      .then((cache) => cache.addAll(PRECACHE))
      .then(() => self.skipWaiting())
  )
})

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.filter((key) => key !== STATIC_CACHE).map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  )
})

self.addEventListener("fetch", (event) => {
  const { request } = event
  if (request.method !== "GET") return

  const url = new URL(request.url)
  if (url.origin !== self.location.origin) return

  // API + auth: never intercepted, always straight to the network.
  if (url.pathname.startsWith("/api/")) return

  // Page navigations: network-only, with the offline page as fallback.
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request).catch(() => caches.match("/offline.html"))
    )
    return
  }

  // Precached static brand assets: cache-first (they are versioned by
  // the SW VERSION above, not by URL).
  if (PRECACHE.includes(url.pathname)) {
    event.respondWith(
      caches.match(request).then((hit) => hit || fetch(request))
    )
  }
  // Everything else (JS/CSS chunks, data): untouched — the browser's
  // normal HTTP cache + Next's own headers govern freshness.
})
