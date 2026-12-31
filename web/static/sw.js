// Service worker: offline app shell for Beacon Chat (LAN PWA).
// Network-first for API/uploads; cache-first for static shell; cached index for navigation.

const CACHE = "beacon-shell-v11";
const SHELL = [
  "/",
  "/static/css/base.css",
  "/static/css/layout.css",
  "/static/css/chat.css",
  "/static/css/overlays.css",
  "/static/js/api.js",
  "/static/js/auth.js",
  "/static/js/call.js",
  "/static/js/composer.js",
  "/static/js/connection.js",
  "/static/js/constants.js",
  "/static/js/crypto.js",
  "/static/js/events.js",
  "/static/js/i18n.js",
  "/static/js/inbound.js",
  "/static/js/jalali.js",
  "/static/js/lightbox.js",
  "/static/js/main.js",
  "/static/js/message_view.js",
  "/static/js/modals.js",
  "/static/js/notifications.js",
  "/static/js/pwa.js",
  "/static/js/render.js",
  "/static/js/settings.js",
  "/static/js/state.js",
  "/static/js/theme.js",
  "/static/manifest.json",
  "/static/icons/icon-192.png",
  "/static/icons/icon-512.png"
];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  // Never cache API or uploads — data must always be live.
  if (url.pathname.startsWith("/api/") || url.pathname.startsWith("/uploads/") || url.pathname === "/upload") return;
  // Navigation requests: network first, fall back to cached shell.
  if (req.mode === "navigate") {
    e.respondWith(
      fetch(req).then((res) => {
        if (res && res.ok) {
          const clone = res.clone();
          caches.open(CACHE).then((c) => c.put("/", clone));
        }
        return res;
      }).catch(() => caches.match("/"))
    );
    return;
  }
  // Static assets: cache-first, then network (and cache the result).
  e.respondWith(
    caches.match(req).then((hit) => {
      if (hit) return hit;
      return fetch(req).then((res) => {
        if (res && res.ok && res.type === "basic") {
          const clone = res.clone();
          caches.open(CACHE).then((c) => c.put(req, clone));
        }
        return res;
      });
    })
  );
});
