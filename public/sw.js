// Service worker do PWA: o jogo abre mesmo sem internet (solo) e carrega mais rápido.
//  • Página do jogo: busca a versão nova na internet primeiro; sem internet, usa a guardada.
//  • Sons, imagens, missões e vozes: usa a guardada e atualiza em segundo plano.
//  • API (/api) e vídeo nunca são guardados.
const CACHE = 'arenaverde-v1';
const CORE = ['/', '/manifest.webmanifest', '/icons/icon-192.png', '/icons/icon-512.png', '/voz/index.json',
  '/sfx/acelerando.mp3', '/sfx/canhao.mp3', '/sfx/esteira_loop.mp3', '/sfx/foguetes.mp3', '/sfx/metralhadora_loop.mp3', '/sfx/missil.mp3', '/sfx/morteiro.mp3', '/sfx/motor_loop.mp3',
  '/missions/comboio.json', '/missions/guarita.json', '/missions/mata.json', '/missions/meianoite.json', '/missions/ninhomae.json', '/missions/noite.json', '/missions/posto.json', '/missions/resgate.json', '/missions/tempestade.json', '/missions/treino.json', '/missions/trem.json', '/missions/vila.json',
  '/main.js', '/main.css']; // os dois últimos só existem no build de teste (ignorados se faltarem)

// guarda o essencial já na instalação: depois disso o modo solo abre sem internet
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => Promise.all(CORE.map((u) => c.add(u).catch(() => {}))))); self.skipWaiting(); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });

self.addEventListener('fetch', (e) => {
  const req = e.request; if (req.method !== 'GET' || req.headers.has('range')) return;
  const url = new URL(req.url);
  const same = url.origin === self.location.origin, fonts = /fonts\.(googleapis|gstatic)\.com$/.test(url.hostname);
  if (!same && !fonts) return;
  if (same && (url.pathname.startsWith('/api/') || url.pathname.startsWith('/video/') || url.pathname === '/sw.js')) return;
  if (req.mode === 'navigate') { // página: rede primeiro
    e.respondWith(fetch(req).then((r) => { const cp = r.clone(); caches.open(CACHE).then((c) => c.put('/', cp)); return r; }).catch(() => caches.match('/').then((r) => r || caches.match(req))));
    return;
  }
  e.respondWith(caches.open(CACHE).then(async (c) => { // demais arquivos: guardado primeiro, atualiza por trás
    const hit = await c.match(req);
    const net = fetch(req).then((r) => { if (r.ok || r.type === 'opaque') c.put(req, r.clone()); return r; }).catch(() => hit);
    return hit || net;
  }));
});
