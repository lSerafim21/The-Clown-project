/* Aventura do Palhaço - service worker (patch 38)
   - guarda o jogo no aparelho para abrir offline
   - o jogo carrega do cache e atualiza em segundo plano (a nova versão vale na próxima abertura)
   - conexões do modo online (PeerJS) passam direto, sem cache */
const VERSAO = 'palhaco-v40';
const SHELL = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png', './icon-maskable-192.png', './icon-maskable-512.png'];
const CDN = ['cdn.jsdelivr.net', 'cdnjs.cloudflare.com', 'fonts.googleapis.com', 'fonts.gstatic.com'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSAO).then(c => Promise.all(SHELL.map(u => c.add(u).catch(() => {})))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSAO).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const mesmaOrigem = url.origin === self.location.origin;
  if (!mesmaOrigem && !CDN.includes(url.hostname)) return; // PeerJS e outros: direto na rede
  if (req.headers.has('range')) return;
  e.respondWith((async () => {
    const cache = await caches.open(VERSAO);
    const chave = (req.mode === 'navigate') ? './index.html' : req;
    const guardado = await cache.match(chave, { ignoreSearch: mesmaOrigem });
    const rede = fetch(req).then(r => {
      if (r && (r.ok || r.type === 'opaque')) cache.put(chave, r.clone()).catch(() => {});
      return r;
    }).catch(() => null);
    if (guardado) { e.waitUntil(rede); return guardado; }
    const r = await rede;
    if (r) return r;
    if (req.mode === 'navigate') { const i = await cache.match('./index.html'); if (i) return i; }
    return new Response('Sem conexão e sem cópia guardada.', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
  })());
});
