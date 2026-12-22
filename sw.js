// Membuat form tetap terbuka tanpa internet.
// Saat online, halaman terbaru selalu diambil dulu, jadi perubahan harga langsung terlihat.
var PREFIX = "order-mitra-sr12-";
var CACHE = PREFIX + "v1";
var FILES = ["./", "manifest.webmanifest", "icons/icon-192.png", "icons/icon-512.png", "icons/apple-touch-icon.png"];

self.addEventListener("install", function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) {
    return c.addAll(FILES.map(function (f) { return new Request(f, { cache: "reload" }); }));
  }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener("activate", function (e) {
  e.waitUntil(caches.keys().then(function (ks) {
    return Promise.all(ks.filter(function (k) { return k.indexOf(PREFIX) === 0 && k !== CACHE; })
      .map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

self.addEventListener("fetch", function (e) {
  var r = e.request;
  if (r.method !== "GET" || r.url.indexOf(self.registration.scope) !== 0) return;
  var key = r.mode === "navigate" ? self.registration.scope : r;
  var net = fetch(r.url, { cache: "no-cache" }).then(function (res) {
    if (!res.ok) return res;
    var copy = res.clone();
    return caches.open(CACHE).then(function (c) { return c.put(key, copy); })
      .catch(function () {}).then(function () { return res; });
  });
  e.waitUntil(net.catch(function () {}));
  // Sinyal lambat: setelah 5 detik pakai salinan tersimpan.
  var slow = new Promise(function (ok) { setTimeout(ok, 5000); }).then(function () { return caches.match(key); })
    .then(function (hit) { return hit || net; });
  e.respondWith(Promise.race([net, slow]).catch(function () {
    return caches.match(key).then(function (hit) { return hit || Response.error(); });
  }));
});
