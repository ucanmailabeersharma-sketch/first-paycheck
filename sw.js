// First Paycheck service worker: lets the app open with no internet.
//
// A service worker is a script the browser runs beside the page. It can answer the
// page's requests itself, so it can hand back saved copies of the app's files.
//   install:  save every app file in a cache named after CACHE_VERSION
//   activate: delete caches from older versions
//   fetch:    answer from the cache first; if a file isn't cached, use the network
//
// When you change ANY file in APP_FILES, bump CACHE_VERSION (v2 -> v3) so phones
// that already installed the app throw away the old copies and fetch the new ones.

const CACHE_VERSION = "v4";
const CACHE_NAME = "first-paycheck-" + CACHE_VERSION;

// Relative paths, so it works on localhost and in a GitHub Pages sub-folder.
const APP_FILES = [
  "./",
  "./index.html",
  "./styles.css",
  "./logic.js",
  "./app.js",
  "./home/main.js",
  "./home/stage.js",
  "./home/painting.js",
  "./home/threads.js",
  "./home/hover.js",
  "./home/slider.js",
  "./art/tax-office-1600.jpg",
  "./art/tax-office-2800.jpg",
  "./art/tax-office-3800.jpg",
  "./manifest.webmanifest",
  "./icon.svg",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(APP_FILES))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) =>
        Promise.all(
          names
            .filter((name) => name.startsWith("first-paycheck-") && name !== CACHE_NAME)
            .map((name) => caches.delete(name))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  // Only this app's own files. Links to irs.gov and dor.georgia.gov go to the network as normal.
  if (request.method !== "GET" || new URL(request.url).origin !== self.location.origin) return;

  event.respondWith(
    caches.match(request, { ignoreSearch: true }).then((cached) => {
      if (cached) return cached;
      return fetch(request).catch((err) => {
        // Offline and not cached: for a page load, fall back to the app page.
        if (request.mode === "navigate") return caches.match("./index.html").then((page) => page || Promise.reject(err));
        throw err;
      });
    })
  );
});
