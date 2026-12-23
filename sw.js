const VERSION = '387577f6cc5eab25';
const FILES = ["./app.js", "./app.webmanifest", "./assets/boy.png", "./assets/breakfast.png", "./assets/card_back.png", "./assets/dinner.png", "./assets/dinnersouth.png", "./assets/girl.png", "./assets/img1.png", "./assets/img10.png", "./assets/img11.png", "./assets/img12.png", "./assets/img13.png", "./assets/img14.png", "./assets/img15.png", "./assets/img16.png", "./assets/img17.png", "./assets/img18.png", "./assets/img19.png", "./assets/img2.png", "./assets/img20.png", "./assets/img3.png", "./assets/img4.png", "./assets/img5.png", "./assets/img6.png", "./assets/img7.png", "./assets/img8.png", "./assets/img9.png", "./assets/lunch.png", "./assets/mark.png", "./assets/time.png", "./icon-180.png", "./icon-192.png", "./icon-512.png", "./", "./style.css"];
// Let an update activate when the previous app windows close.
const prefix = 'cumeal:' + self.registration.scope + ':';
const cacheName = prefix + VERSION;
const root = new URL(self.registration.scope);
const urls = FILES.map(file => new URL(file, root).href);
self.addEventListener('install', event => {
  event.waitUntil(caches.open(cacheName).then(cache =>
    cache.addAll(urls.map(url => new Request(url, { cache:'reload' })))));
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const old = (await caches.keys()).filter(key => key.startsWith(prefix) && key !== cacheName);
    await Promise.all(old.map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== root.origin) return;
  url.search = '';
  url.hash = '';
  const key = url.href === root.href + 'index.html' ? root.href : url.href;
  if (!urls.includes(key)) return;
  event.respondWith((async () => {
    const cache = await caches.open(cacheName);
    return (await cache.match(key)) || fetch(req);
  })());
});
