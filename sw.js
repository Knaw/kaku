// Keeps the whole app on the device so it opens and reads handwriting offline.
// Run stamp.py after changing any file: it updates the version and the fingerprints below.
const V = 'kaku-6';
const FILES = {
  "index.html": "500c217af52b0e66",
  "manifest.webmanifest": "0ed88b6e099d8ec4",
  "app.js": "1a520f518b5d738e",
  "engine.js": "05704f686aedaa76",
  "phrases.js": "1661f340b98601de",
  "reader.js": "13336ed80a040015",
  "recog.js": "95160a778b59ae06",
  "store.js": "ee01d89f60d6f879",
  "translate.js": "9fcb664f6509b51a",
  "worker.js": "54f40db085fee8c0",
  "data/kanji.json": "dbb646814b64fd60",
  "data/splits.json": "e95698223bf2731c",
  "data/strokes.json": "1416da6e14169976",
  "data/words.json": "2f3c78772a80f253",
  "icons/icon-180.png": "3f51006e65f7e237",
  "icons/icon-192.png": "f148509fdf05d18f",
  "icons/icon-512.png": "d555b47439d0a09e"
};
async function get(c, f) {
  const r = await fetch(new Request(f, { cache: 'reload' })); if (!r.ok) throw new Error(f);
  const b = await r.arrayBuffer(), h = [...new Uint8Array(await crypto.subtle.digest('SHA-256', b))].map(x => x.toString(16).padStart(2, '0')).join('').slice(0, 16);
  if (h !== FILES[f]) throw new Error('Old copy of ' + f); // the update is dropped and tried again on a later visit
  const res = () => new Response(b.slice(0), { headers: { 'Content-Type': r.headers.get('Content-Type') || '' } });
  await c.put(f, res()); if (f === 'index.html') await c.put('./', res());
}
addEventListener('install', e => e.waitUntil(caches.delete(V).then(() => caches.open(V)).then(c => Promise.all(Object.keys(FILES).map(f => get(c, f)))).catch(async e => { await caches.delete(V); throw e; }).then(() => skipWaiting())));
addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== V).map(x => caches.delete(x)))).then(() => clients.claim())));
addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith(caches.open(V).then(c => c.match(e.request, { ignoreSearch: true })).then(r => r || fetch(e.request)));
});
