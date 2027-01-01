// Offline support: serve from cache, refresh the cache in the background.
const CACHE = 'knitnook-v56', SCAN = 'knitnook-scan-1'; // the big label reader and photo model files are kept apart, so updates do not fetch them again
const FILES = ['./', 'index.html', 'css/style.css', 'js/app.js', 'js/sweater.js', 'js/garments.js', 'js/care.js', 'js/label.js', 'js/scan.js', 'js/compare.js', 'js/flatten.js', 'js/symbols.js', 'js/themes.js', 'js/pile.js', 'js/prints.js', 'img/yarn-thick.webp', 'img/yarn-medium.webp', 'img/yarn-fine.webp', 'img/yarn-fluffy.webp', 'img/balls/0.webp', 'img/balls/1.webp', 'img/balls/2.webp', 'img/balls/3.webp', 'img/balls/4.webp', 'img/balls/5.webp', 'img/balls/6.webp', 'img/balls/7.webp', 'img/balls/8.webp', 'img/balls/snow-123.webp', 'img/balls/snow-124.webp', 'img/balls/snow-141.webp', 'img/balls/snow-138.webp', 'img/balls/snow-146.webp', 'img/balls/snow-139.webp', 'img/balls/snow-142.webp', 'img/balls/snow-143.webp', 'img/balls/snow-137.webp', 'img/balls/snow-140.webp', 'img/balls/snow-136.webp', 'img/balls/baby-merino-106.webp', 'img/balls/baby-merino-101.webp', 'img/balls/baby-merino-104.webp', 'img/balls/baby-merino-103.webp', 'img/balls/baby-merino-105.webp', 'img/balls/baby-merino-100.webp', 'img/balls/baby-merino-102.webp', 'img/prints/snow-123.webp', 'img/prints/snow-124.webp', 'img/prints/snow-141.webp', 'img/prints/snow-138.webp', 'img/prints/snow-146.webp', 'img/prints/snow-139.webp', 'img/prints/snow-142.webp', 'img/prints/snow-143.webp', 'img/prints/snow-137.webp', 'img/prints/snow-140.webp', 'img/prints/snow-136.webp', 'img/prints/baby-merino-106.webp', 'img/prints/baby-merino-101.webp', 'img/prints/baby-merino-104.webp', 'img/prints/baby-merino-103.webp', 'img/prints/baby-merino-105.webp', 'img/prints/baby-merino-100.webp', 'img/prints/baby-merino-102.webp', 'js/knits.js', 'img/yarn-card.svg', 'img/yarn-pile.svg', 'js/photo.js', 'js/shadow.js', 'js/lab.js', 'js/look.js', 'js/feel.js', 'js/stripes.js', 'js/bands.js', 'js/motifs.js', 'js/shade.js', 'js/yarns.js', 'js/waist.js', 'js/light.js', 'js/chart.js', 'js/grid.js', 'js/pdf.js', 'js/guide.js', 'vendor/pdf.min.mjs', 'vendor/pdf.worker.min.mjs',
  'fonts/fredoka.woff2', 'fonts/nunito.woff2', 'manifest.webmanifest', 'icons/icon-192.png'];

self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(
  caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE && k !== SCAN).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  if (/\/vendor\/(scan|look)\//.test(req.url)) { e.respondWith(caches.open(SCAN).then(async (c) => (await c.match(req)) || fetch(req).then((res) => { if (res.ok) c.put(req, res.clone()); return res; }))); return; }
  e.respondWith(caches.open(CACHE).then(async (cache) => {
    const hit = await cache.match(req, { ignoreSearch: true });
    const fresh = fetch(req).then((res) => { if (res.ok) cache.put(req, res.clone()); return res; }).catch(() => hit);
    return hit || fresh;
  }));
});
