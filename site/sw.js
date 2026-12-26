// Network first, so updates show at once; the cache only lets the app open on a bad connection.
const CACHE = "green-piano-v1";
const FILES = ["./", "style.css", "app.js", "manifest.webmanifest", "icon-192.png"];
self.addEventListener("install", e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener("activate", e => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", e => {
  const { request: r } = e;
  if (r.method !== "GET" || new URL(r.url).origin !== location.origin) return; // YouTube goes straight through
  e.respondWith(fetch(r).then(res => {
    if (res.ok) { const copy = res.clone(); e.waitUntil(caches.open(CACHE).then(c => c.put(r, copy))); }
    return res;
  }).catch(async () => (await caches.match(r, { ignoreSearch: true })) || (r.mode === "navigate" ? caches.match("./") : Response.error())));
});
