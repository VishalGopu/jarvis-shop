// Makes the web app installable. Everything comes from the network first (a new version shows at once); the last copy
// of app pages and files is used when the network is down. Live data (/api, /phone, /pay) is never cached.
const CACHE = "chitragupta-v11";
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin || /^\/(api|phone|pay)\//.test(url.pathname)) return;
  const key = e.request.mode === "navigate" ? "/" : url.pathname;
  e.respondWith(fetch(e.request).then((r) => {
    if (r.ok) { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(key, copy)); }
    return r;
  }).catch(async () => (await caches.match(key)) || Response.error()));
});
