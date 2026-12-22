const CACHE_NAME = "literatrack-offline-v1";

const PRECACHE_ROUTES = [
  "/",
  "/login",
  "/admin",
  "/admin/students",
  "/admin/teachers",
  "/admin/classes",
  "/admin/attendance",
  "/teacher",
  "/teacher/classes",
  "/teacher/attendance",
  "/teacher/notes",
  "/teacher/students",
  "/student",
  "/student/classes",
  "/student/attendance",
  "/student/notes",
  "/student/profile",
  "/manifest.json",
  "/icon.svg",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return Promise.allSettled(
        PRECACHE_ROUTES.map((url) =>
          fetch(url, { credentials: "same-origin" })
            .then((res) => {
              if (res.ok) return cache.put(url, res);
            })
            .catch(() => {})
        )
      );
    })
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // Only handle same-origin GET requests
  if (request.method !== "GET" || url.origin !== self.location.origin) {
    return;
  }

  // Skip Next.js HMR/dev websocket endpoints
  if (url.pathname.startsWith("/_next/webpack-hmr") || url.pathname.startsWith("/api/")) {
    return;
  }

  // Cache-first for static assets (_next/static, icons, fonts)
  if (
    url.pathname.startsWith("/_next/static/") ||
    url.pathname.endsWith(".svg") ||
    url.pathname.endsWith(".png") ||
    url.pathname.endsWith(".jpg") ||
    url.pathname.endsWith(".woff2") ||
    url.pathname === "/manifest.json"
  ) {
    event.respondWith(
      caches.match(request).then((cached) => {
        if (cached) return cached;
        return fetch(request)
          .then((res) => {
            if (res.ok) {
              const clone = res.clone();
              caches.open(CACHE_NAME).then((cache) => cache.put(request, clone));
            }
            return res;
          })
          .catch(() => cached || Response.error());
      })
    );
    return;
  }

  // Network-first with cache fallback for HTML pages & RSC requests
  event.respondWith(
    fetch(request)
      .then((res) => {
        if (res.ok) {
          const clone = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, clone));
        }
        return res;
      })
      .catch(async () => {
        const cached = await caches.match(request);
        if (cached) return cached;
        if (request.mode === "navigate") {
          const fallback =
            (await caches.match(url.pathname)) ||
            (await caches.match("/login")) ||
            (await caches.match("/"));
          if (fallback) return fallback;
        }
        return new Response("Offline — please reconnect to load this page for the first time.", {
          status: 503,
          headers: { "Content-Type": "text/plain" },
        });
      })
  );
});
