/* Service worker: makes the magazine fast on repeat visits and usable with a weak connection.
   - catalog data: network first (always the newest published version), cached copy as fallback
   - product images: cache first (file names are content hashes, so they never go stale)
   - page shell: stale-while-revalidate */
var VERSION = 'fz-a2d70b2b42';
var IMG_CACHE = 'fz-images-v1';
var SHELL = ['./', 'index.html', 'css/app.css', 'js/text.js', 'js/app.js', 'assets/mark-mask.png', 'assets/mark-tile-256.webp', 'assets/favicon.png'];
var MAX_IMAGES = 900;

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(VERSION).then(function (c) { return c.addAll(SHELL); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k !== VERSION && k !== IMG_CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
function trim(cache) {
  return cache.keys().then(function (keys) {
    if (keys.length <= MAX_IMAGES) return;
    return Promise.all(keys.slice(0, keys.length - MAX_IMAGES).map(function (k) { return cache.delete(k); }));
  });
}
self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.indexOf('/data/') >= 0) {
    e.respondWith(fetch(req).then(function (res) {
      if (res.ok) { var copy = res.clone(); caches.open(VERSION).then(function (c) { c.put(req, copy); }); }
      return res;
    }).catch(function () { return caches.match(req); }));
  } else if (url.pathname.indexOf('/images/') >= 0) {
    e.respondWith(caches.open(IMG_CACHE).then(function (c) {
      return c.match(req).then(function (hit) {
        return hit || fetch(req).then(function (res) {
          if (res.ok) { c.put(req, res.clone()).then(function () { return trim(c); }); }
          return res;
        });
      });
    }));
  } else {
    e.respondWith(caches.open(VERSION).then(function (c) {
      return c.match(req).then(function (hit) {
        var net = fetch(req).then(function (res) { if (res.ok) c.put(req, res.clone()); return res; }).catch(function () { return hit; });
        return hit || net;
      });
    }));
  }
});
