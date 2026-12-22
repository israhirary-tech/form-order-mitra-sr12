/* Form Order Mitra SR12 — service worker
   Network-first for HTML so mitra get latest prices/SKUs from GitHub Pages.
   Cache-first for the app shell (manifest + icons) with offline fallback. */
var CACHE = "sr12-order-shell-v1";
var SHELL = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/icon-512-maskable.png",
  "./icons/apple-touch-icon.png",
  "./icons/favicon-32.png"
];

self.addEventListener("install", function (event) {
  event.waitUntil(
    caches.open(CACHE).then(function (cache) {
      return cache.addAll(SHELL);
    }).then(function () {
      return self.skipWaiting();
    })
  );
});

self.addEventListener("activate", function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (key) {
        if (key !== CACHE) return caches.delete(key);
      }));
    }).then(function () {
      return self.clients.claim();
    })
  );
});

function isHTMLRequest(req) {
  if (req.mode === "navigate") return true;
  var accept = req.headers.get("accept") || "";
  return req.method === "GET" && accept.indexOf("text/html") !== -1;
}

function putInCache(req, res) {
  if (!res || !res.ok) return;
  var copy = res.clone();
  caches.open(CACHE).then(function (cache) {
    cache.put(req, copy);
  });
}

self.addEventListener("fetch", function (event) {
  var req = event.request;
  if (req.method !== "GET") return;

  var url;
  try {
    url = new URL(req.url);
  } catch (e) {
    return;
  }
  if (url.origin !== self.location.origin) return;

  if (isHTMLRequest(req)) {
    event.respondWith(
      fetch(req).then(function (res) {
        if (res && res.ok) {
          var copyIndex = res.clone();
          var copyRoot = res.clone();
          caches.open(CACHE).then(function (cache) {
            cache.put("./index.html", copyIndex);
            cache.put("./", copyRoot);
            cache.put(req, res.clone());
          });
        }
        return res;
      }).catch(function () {
        return caches.match(req).then(function (cached) {
          if (cached) return cached;
          return caches.match("./index.html").then(function (indexCached) {
            return indexCached || caches.match("./");
          });
        });
      })
    );
    return;
  }

  event.respondWith(
    caches.match(req).then(function (cached) {
      var network = fetch(req).then(function (res) {
        putInCache(req, res);
        return res;
      }).catch(function () {
        return cached;
      });
      return cached || network;
    })
  );
});
