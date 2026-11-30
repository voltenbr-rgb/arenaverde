// Arena Verde — service worker: funciona offline e pega versões novas automaticamente.
const V = "arenaverde-v76";
const REGION_CACHE = "arenaverde-regions-v1";
const SHELL = [
  "/",
  "/style.css",
  "/game.js",
  "/models/merkava_mk4.glb",
  "/tank3d.html",
  "/tank3d.css",
  "/tank3d.js",
  "/region-manager.js",
  "/region-manager.css",
  "/regions/manifest.json",
  "/manifest.webmanifest",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/icons/icon-maskable-512.png",
  "/icons/apple-touch-icon.png",
  ...["rifle", "grenade", "tank", "missile", "mine", "wire"].flatMap((k) => [
    `/assets/cards/art-${k}.jpg`,
    `/assets/cards/card-${k}.jpg`,
    `/assets/sprites/${k}.png`,
  ]),
  ...["normal", "runner", "armored", "spitter", "boss"].map((k) => `/assets/sprites/z_${k}.png`),
];

self.addEventListener("install", (e) => {
  e.waitUntil(
    caches
      .open(V)
      .then((c) => c.addAll(SHELL))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((ks) => Promise.all(ks.filter((k) => k !== V && k !== REGION_CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin === location.origin && url.pathname.startsWith("/api/")) return; // ranking sempre online

  // Conteúdo de regiões: cache persistente separado do shell do jogo.
  // Assim, mapas podem ser baixados/removidos por pacote sem inflar o cache inicial.
  if (url.origin === location.origin && (url.pathname.startsWith("/assets/maps/") || url.pathname.startsWith("/assets/regions/"))) {
    e.respondWith(
      caches.open(REGION_CACHE).then(async (cache) => {
        const hit = await cache.match(req, { ignoreSearch: true });
        if (hit) return hit;
        try {
          const res = await fetch(req);
          if (res.ok) await cache.put(req, res.clone());
          return res;
        } catch (err) {
          return new Response("Conteúdo desta região ainda não está disponível offline.", { status: 503, statusText: "Region not cached" });
        }
      }),
    );
    return;
  }

  // Página: rede primeiro (pega atualizações), cache se estiver offline
  if (req.mode === "navigate") {
    e.respondWith(
      fetch(req)
        .then((res) => {
          const cp = res.clone();
          caches.open(V).then((c) => c.put("/", cp));
          return res;
        })
        .catch(() => caches.match(req).then((hit) => hit || caches.match("/"))),
    );
    return;
  }

  // Código do jogo (js, css, manifest): rede primeiro, para as atualizações aparecerem na hora.
  // Sem internet, usa a cópia guardada.
  const isCode = url.origin === location.origin && /\.(js|css|webmanifest)$/.test(url.pathname);
  if (isCode) {
    e.respondWith(
      fetch(req, { cache: "no-cache" })
        .then((res) => {
          const cp = res.clone();
          caches.open(V).then((c) => c.put(req, cp));
          return res;
        })
        .catch(() => caches.match(req, { ignoreSearch: true })),
    );
    return;
  }

  // Imagens e fonte: cache primeiro (não mudam), atualizando em segundo plano
  if (url.origin === location.origin || /fonts\.(googleapis|gstatic)\.com$/.test(url.hostname)) {
    e.respondWith(
      caches.match(req).then((hit) => {
        const net = fetch(req)
          .then((res) => {
            if (res.ok || res.type === "opaque") {
              const cp = res.clone();
              caches.open(V).then((c) => c.put(req, cp));
            }
            return res;
          })
          .catch(() => hit);
        return hit || net;
      }),
    );
  }
});
