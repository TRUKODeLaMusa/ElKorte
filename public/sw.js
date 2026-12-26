const CACHE_NAME = "el-korte-shell-v3";
const ASSETS = ["/manifest.json", "/images/el-korte-logo.jpg", "/icons/icon-192.jpg"];
const OFFLINE_HTML =
  "<!doctype html><html lang='es'><body style='background:#0B0D0F;color:#F4F1EA;font-family:sans-serif;display:flex;align-items:center;justify-content:center;min-height:100vh;text-align:center;padding:24px'><div><h1 style='color:#D4FF00'>Sin conexión</h1><p>Revisa tu internet e intenta recargar El Korte.</p></div></body></html>";

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS)).catch(() => undefined)
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  const url = new URL(event.request.url);
  if (url.pathname.startsWith("/api/")) return;

  // No cachear rutas HTML dinámicas (/panel, /admin, /b, /reserva) para evitar datos obsoletos
  const isStaticAsset =
    url.origin === self.location.origin &&
    (url.pathname.startsWith("/_next/static/") ||
      url.pathname.startsWith("/images/") ||
      url.pathname.startsWith("/icons/") ||
      url.pathname === "/manifest.json");

  if (!isStaticAsset) {
    const isPanelNav =
      url.origin === self.location.origin &&
      (event.request.mode === "navigate" || url.pathname.startsWith("/panel"));

    if (isPanelNav) {
      // Network-first con fallback a caché para que /panel funcione offline durante cortes de luz
      event.respondWith(
        fetch(event.request)
          .then((res) => {
            if (res.ok) {
              const copy = res.clone();
              caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
            }
            return res;
          })
          .catch(async () => {
            const cached = await caches.match(event.request);
            if (cached) return cached;
            return new Response(OFFLINE_HTML, {
              status: 503,
              headers: { "Content-Type": "text/html; charset=utf-8" },
            });
          })
      );
      return;
    }

    event.respondWith(
      fetch(event.request).catch(
        () =>
          new Response(OFFLINE_HTML, {
            status: 503,
            headers: { "Content-Type": "text/html; charset=utf-8" },
          })
      )
    );
    return;
  }

  event.respondWith(
    caches.match(event.request).then(
      (cached) =>
        cached ||
        fetch(event.request).then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
          }
          return res;
        })
    )
  );
});

self.addEventListener("push", (event) => {
  let data = {};
  if (event.data) {
    try {
      data = event.data.json();
    } catch {
      data = { body: event.data.text() };
    }
  }
  event.waitUntil(
    self.registration.showNotification(data.title || "El Korte", {
      body: data.body || "Actualización de tu turno en silla.",
      icon: "/icons/icon-192.jpg",
      badge: "/icons/icon-192.jpg",
      data: data.url || "/",
    })
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(self.clients.openWindow(event.notification.data || "/"));
});
