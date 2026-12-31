// Keeps the whole app on the device so it opens and reads handwriting offline.
// After changing any file, raise the version so devices pick it up.
const V = 'kaku-2';
const FILES = ['./', 'index.html', 'app.js', 'store.js', 'translate.js', 'recog.js', 'engine.js', 'reader.js', 'worker.js', 'manifest.webmanifest', 'data/strokes.json', 'data/kanji.json', 'data/words.json', 'data/splits.json', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png'];
addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => skipWaiting())));
addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== V).map(x => caches.delete(x)))).then(() => clients.claim())));
addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(r => r || fetch(e.request)));
});
