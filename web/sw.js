/**
 * Service Worker PWA — Verifica Diários & Central de Editais
 * - Cache-first para shell estático, PDF.js e PDFs de editais já visualizados
 * - Network-first com fallback para cache em endpoints GET da API
 */

const CACHE_STATIC = "vdo-static-v19";
const CACHE_API = "vdo-api-v2";
const CACHE_PDF = "vdo-pdf-v2";

const APP_SHELL = [
  "/",
  "/manifest.webmanifest",
  "/icon.svg",
  "/css/app.css",
  "/js/app.js",
  "/js/api.js",
  "/js/offline-db.js",
  "/js/views/dashboard.js",
  "/js/views/configuracoes.js",
  "/js/views/editais.js",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_STATIC).then((cache) => cache.addAll(APP_SHELL)).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  const keep = new Set([CACHE_STATIC, CACHE_API, CACHE_PDF]);
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => !keep.has(k)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // 1. PDFs de editais e assets do PDF.js -> Cache-first (permite leitura 100% offline)
  if (url.pathname.startsWith("/static/pdfjs/") || /^\/api\/editais\/\d+\/pdf/.test(url.pathname)) {
    event.respondWith(
      caches.open(CACHE_PDF).then(async (cache) => {
        const cached = await cache.match(req);
        if (cached) return cached;
        const fresh = await fetch(req);
        if (fresh.ok) cache.put(req, fresh.clone());
        return fresh;
      })
    );
    return;
  }

  // 2. Leituras GET da API -> Network-first com fallback para cache offline
  if (url.pathname.startsWith("/api/")) {
    event.respondWith(
      caches.open(CACHE_API).then(async (cache) => {
        try {
          const fresh = await fetch(req);
          if (fresh.ok) cache.put(req, fresh.clone());
          return fresh;
        } catch {
          const cached = await cache.match(req);
          if (cached) return cached;
          return new Response(
            JSON.stringify({ detail: "Sem conexão e sem dados em cache para esta rota." }),
            { status: 503, headers: { "Content-Type": "application/json" } }
          );
        }
      })
    );
    return;
  }

  // 3. App Shell estático -> Stale-while-revalidate
  event.respondWith(
    caches.open(CACHE_STATIC).then(async (cache) => {
      const cached = await cache.match(req);
      const networkPromise = fetch(req)
        .then((fresh) => {
          if (fresh.ok) cache.put(req, fresh.clone());
          return fresh;
        })
        .catch(() => null);
      return cached || (await networkPromise) || new Response("Offline", { status: 503 });
    })
  );
});
