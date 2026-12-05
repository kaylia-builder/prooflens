/* Only public offline artwork is cached. Orders, keys, receipts and RPC results are network-only. */
const CACHE_NAME = "prooflens-offline-__CACHE_VERSION__";
const OFFLINE_URL = "/workbench/offline.html";
const PUBLIC_FILES = [OFFLINE_URL, "/workbench/icons/icon-192.png", "/workbench/icons/icon-512.png",
  "/workbench/icons/maskable-512.png", "/workbench/icons/apple-touch-icon.png"];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(PUBLIC_FILES)));
  // Do not skipWaiting: an update must not replace a worker underneath an active wallet session.
});
self.addEventListener("activate", (event) => {
  event.waitUntil(caches.keys().then((names) => Promise.all(names
    .filter((name) => name.startsWith("prooflens-offline-") && name !== CACHE_NAME)
    .map((name) => caches.delete(name)))));
});
self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;
  if (request.mode === "navigate" && url.pathname === "/") {
    event.respondWith(fetch(request).catch(async () => {
      const cached = await (await caches.open(CACHE_NAME)).match(OFFLINE_URL);
      return cached || new Response("ProofLens is offline. Reconnect before using the workbench.", {
        status: 503, headers: { "content-type": "text/plain; charset=utf-8" },
      });
    }));
  } else if (PUBLIC_FILES.includes(url.pathname) && !url.search) {
    event.respondWith(caches.open(CACHE_NAME).then(async (cache) => (await cache.match(url.pathname)) || fetch(request)));
  }
});
