// Service Worker: hält nur das App-Gerüst (HTML, JS, CSS, Schriften, Icons) für den Offline-Start vor.
// Bibeltexte und Notizen gehen NIE durch diesen Cache – Anfragen an Supabase (andere Domain) werden ignoriert.
const CACHE = 'bibel-app-20261202170153'; // Kennung wird beim Bauen eingesetzt – jede Version hat ihren eigenen Speicher
const SHELL = ['./', './manifest.webmanifest', './icon.svg', './icon-192.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;
  // Versionsabfrage immer direkt vom Server (sonst würde ein Update nie bemerkt)
  if (url.pathname.endsWith('/version.json')) return;

  // Seitenaufruf: erst Netz (damit Updates sofort ankommen), offline aus dem Cache
  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put('./', copy));
          return res;
        })
        .catch(() => caches.match('./')),
    );
    return;
  }

  // Dateien mit Hash im Namen ändern sich nie → Cache zuerst
  e.respondWith(
    caches.match(req).then(
      (hit) =>
        hit ||
        fetch(req).then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(req, copy));
          }
          return res;
        }),
    ),
  );
});
