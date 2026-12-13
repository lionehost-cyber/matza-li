const cacheName = "metza-li-bezol-v26";
const assets = ["./", "./index.html", "./app.js?v=26", "./hotels.js", "./flights.js?v=26", "./kosher.js", "./barcode-format.js", "./kosher-barcode.js", "./airports.json", "./photo.js", "./visual-products.js", "./visual-categories.js", "./ai-search.js?v=26", "./styles.css", "./hotels.css", "./refresh.css?v=26", "./manifest.webmanifest", "./icon-192.png", "./icon-512.png"];
self.addEventListener("install", event => {
  event.waitUntil(caches.open(cacheName).then(cache => cache.addAll(assets)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(
    keys.filter(key => key.startsWith("metza-li-bezol-") && key !== cacheName).map(key => caches.delete(key))
  )).then(() => self.clients.claim()));
});
self.addEventListener("fetch", event => {
  if (event.request.method !== "GET" || new URL(event.request.url).origin !== self.location.origin) return;
  event.respondWith(fetch(event.request).catch(() =>
    caches.match(event.request).then(response => response || (event.request.mode === "navigate" ? caches.match("./") : Response.error()))
  ));
});
