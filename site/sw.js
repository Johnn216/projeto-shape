// Casca offline do app. A versão muda a cada publicação; o banco nunca passa por aqui.
const VERSAO = 'shape-202612282113';
const CASCA = ['./', 'index.html', 'tema.css', 'app.css', 'dieta.css', 'layout.css', 'treino.css', 'manifest.webmanifest', 'vendor/supabase.js', 'js/tema.js', 'js/config.js', 'js/semente.js', 'js/nucleo.js', 'js/treinador.js', 'js/plano.js', 'js/editor.js', 'js/alimentos.js', 'js/dieta.js', 'js/dieta-tela.js', 'js/ajustes.js', 'js/treino.js', 'js/corpo.js', 'js/app.js', 'icons/icon-192.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(VERSAO).then(c => c.addAll(CASCA)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSAO).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith(caches.open(VERSAO).then(async c => {
    const guardado = await c.match(e.request, {ignoreSearch: true});
    const rede = fetch(e.request).then(r => { if (r.ok) c.put(e.request, r.clone()); return r; }).catch(() => guardado || c.match('index.html'));
    return guardado || rede;
  }));
});
