const cacheName = "zj-shell-2";
self.addEventListener("install", (event) =>
  event.waitUntil(
    (async () => {
      const cache = await caches.open(cacheName);
      const html = await fetch("/");
      await cache.addAll([
        "/icon-192.png",
        "/mark.svg",
        "/note.svg",
        "/wallet.svg",
        "/fonts/archivo.woff2",
        "/fonts/tc.woff2",
        "/icon-512.png",
        "/manifest.webmanifest",
        ...Array.from(
          (await html.clone().text()).matchAll(/"(\/assets\/[^"]+)"/g),
          (m) => m[1],
        ),
      ]);
      await cache.put("/", html);
    })(),
  ),
);
self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (
    url.origin !== location.origin ||
    url.pathname.startsWith("/api/") ||
    event.request.method !== "GET"
  )
    return;
  event.respondWith(
    fetch(event.request)
      .then((r) => {
        if (r.ok) {
          const copy = r.clone();
          caches
            .open(cacheName)
            .then((c) => c.put(url.pathname, copy))
            .catch(() => {});
        }
        return r;
      })
      .catch(() => caches.match(url.pathname)),
  );
});
