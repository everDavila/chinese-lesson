// Service worker mínimo: guarda solo archivos estáticos que no cambian (código con hash,
// ilustraciones de Xiaomo, trazos de hanzi-writer). Nunca páginas, ni datos del alumno,
// ni Supabase: eso siempre va a la red, para que el progreso se vea fresco.
const CACHE = "renshi-static-v1";
const STATIC = [/^\/_next\/static\//, /^\/mascot\//, /^\/hanzi-writer\//];

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || !STATIC.some((re) => re.test(url.pathname))) return;
  event.respondWith(
    caches.open(CACHE).then(async (cache) => {
      const hit = await cache.match(request);
      if (hit) return hit;
      const res = await fetch(request);
      if (res.ok) cache.put(request, res.clone());
      return res;
    }),
  );
});
