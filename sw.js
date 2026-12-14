const CACHE = 'reptopia-pwa-v1214.79';
const ASSETS = ['./', 'index.html', 'styles.css', 'app.js', 'formulas.js', 'formulaEngine.js', 'mathDisplay.js', 'settingsExamples.js', 'formulaChooser.js', 'manifest.json', 'icon.svg'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((names) => Promise.all(
    names.filter((name) => name.startsWith('reptopia-pwa-') && name !== CACHE)
      .map((name) => caches.delete(name))
  )).then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    fetch(e.request)
      .then((res) => {
        if (res.ok && res.status !== 206) {
          const clone = res.clone();
          e.waitUntil(caches.open(CACHE).then((c) => c.put(e.request, clone)));
        }
        return res;
      })
      .catch(() => caches.match(e.request))
  );
});
