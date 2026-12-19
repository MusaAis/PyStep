"use strict";
// Service worker: after the first visit the lessons and Python keep working without a connection.
// Change VERSION when a file in SHELL changes, so learners get the new files.
var VERSION = "pystep-3";
var SHELL = ["/", "/style.css", "/config.js", "/pyrun.js", "/highlight.js", "/progress.js", "/app.js", "/runner.js", "/runner.py"];
var PYTHON_HOST = "https://cdn.jsdelivr.net";

self.addEventListener("install", function (e) {
  e.waitUntil(caches.open(VERSION).then(function (c) { return c.addAll(SHELL); }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener("activate", function (e) {
  e.waitUntil(
    caches.keys()
      .then(function (keys) { return Promise.all(keys.filter(function (k) { return k !== VERSION; }).map(function (k) { return caches.delete(k); })); })
      .then(function () { return self.clients.claim(); })
  );
});

// The page and the lessons: ask the network first so updates arrive, fall back to the saved copy.
function networkFirst(req) {
  return fetch(req).then(function (res) {
    if (res.ok) { var copy = res.clone(); caches.open(VERSION).then(function (c) { c.put(req, copy); }); }
    return res;
  }).catch(function () {
    return caches.match(req).then(function (hit) { return hit || Response.error(); });
  });
}

// Python files never change at a pinned version: use the saved copy, download once.
function savedFirst(req) {
  return caches.match(req).then(function (hit) {
    if (hit) return hit;
    return fetch(req).then(function (res) {
      if (res.ok || res.type === "opaque") { var copy = res.clone(); caches.open(VERSION).then(function (c) { c.put(req, copy); }); }
      return res;
    });
  });
}

self.addEventListener("fetch", function (e) {
  var req = e.request;
  if (req.method !== "GET") return;
  var url = new URL(req.url);
  if (url.origin === self.location.origin) e.respondWith(networkFirst(req));
  else if (url.origin === PYTHON_HOST && url.pathname.indexOf("/pyodide/") === 0) e.respondWith(savedFirst(req));
});
