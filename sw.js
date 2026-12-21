// Guarda la app (no los datos) para que abra sin conexión. Los datos van siempre a Supabase.
const V = 'avestruz-v10';
const APP = ['./', 'index.html', 'app.js', 'manifest.webmanifest', 'vendor/supabase.min.js', 'vendor/jspdf.umd.min.js', 'icons/icon-192.png', 'icons/icon-512.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(V).then(c => c.addAll(APP))); self.skipWaiting(); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('avestruz-v') && k !== V).map(k => caches.delete(k))))); self.clients.claim(); });
// «Compartir → Avestruz» desde otra app (p. ej. el extracto de la tarjeta en Bankinter):
// se guarda el archivo aquí y la app lo sube a Supabase al abrirse.
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method === 'POST' && u.pathname.endsWith('/compartir')) {
    e.respondWith((async () => {
      const f = await e.request.formData();
      const c = await caches.open('compartidos');
      for (const a of f.getAll('archivos')) {
        if (a && a.size) await c.put('compartido/' + Date.now() + '/' + encodeURIComponent(a.name || 'archivo'),
          new Response(a, {headers: {'Content-Type': a.type || 'application/octet-stream'}}));
      }
      return Response.redirect('./?compartido=1', 303);
    })());
    return;
  }
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(r => { const c = r.clone(); caches.open(V).then(x => x.put(e.request, c)); return r; })
    .catch(() => caches.match(e.request)));
});
