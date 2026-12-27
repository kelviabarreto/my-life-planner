// Deixa o site abrir sem internet no computador: usa a rede quando há, e a última cópia quando não há.
addEventListener('install', e => { skipWaiting(); e.waitUntil(caches.open('mlp').then(c => c.addAll(['./', 'carregador.js', 'telas.json', 'icone-192.png', 'manifest.webmanifest']))); });
addEventListener('activate', e => e.waitUntil(clients.claim()));
addEventListener('fetch', e => {
  const u = new URL(e.request.url), font = /^fonts\.(googleapis|gstatic)\.com$/.test(u.host);
  if (e.request.method !== 'GET' || (u.origin !== location.origin && !font)) return;
  e.respondWith((async () => {
    const c = await caches.open('mlp'), kept = font && await c.match(e.request); if (kept) return kept;
    try { const r = await fetch(e.request); if (r.ok || r.type === 'opaque') c.put(e.request, r.clone()); return r; }
    catch (x) { const k = await c.match(e.request, { ignoreSearch: true }); if (k) return k; throw x; }
  })());
});
