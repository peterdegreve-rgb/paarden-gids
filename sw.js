// Offline shell for the tablet. Text and fonts are cached before the photos.
// A new cache waits until the child taps to open it. The previous cache,
// including photos already on the tablet, stays until that tap.
// The one meadow recording can be cached. Any other video stays on the network.

import { product } from "./src/product.js";
import { CACHE_NAME, VIDEO_PATH, VIDEO_WEBM, mainPhotoUrls, photoSet, shellCopy, videoRangePlan } from "./src/shell.js";

const CACHE = "paarden-gids-shell-v9";
if (CACHE !== CACHE_NAME) throw new Error("cache-name");
const SHELL = [
  "/",
  "/index.html",
  "/app.css",
  "/app.js",
  "/src/logic.js",
  "/src/store.js",
  "/src/copy.js",
  "/src/render.js",
  "/src/shell.js",
  "/src/product.js",
  "/content/site.json",
  "/favicon.svg",
  "/manifest.webmanifest",
  "/icons/icon-180.png",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/fonts/fraunces.woff2",
  "/fonts/fraunces-italic.woff2",
  "/fonts/source-sans-3.woff2",
  "/fonts/source-sans-3-italic.woff2",
  "/rassen",
  "/kaart",
  "/lichaam",
  "/gangen",
  "/verzorging",
  "/check",
  "/uitrusting",
  "/disciplines",
];

const PHOTO_AT_ONCE = 2;
const videoBlobs = new Map();
let filling = null;

self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    try {
      const cache = await caches.open(CACHE);
      await putAll(cache, SHELL);
    } catch (error) {
      const keys = await caches.keys();
      if (keys.some((key) => key !== CACHE)) await caches.delete(CACHE);
      throw error;
    }
    const clients = await self.clients.matchAll({ includeUncontrolled: true });
    for (const client of clients) client.postMessage({ type: "update-ready" });
  })());
});

self.addEventListener("message", (event) => {
  if (event.data?.type === "skip-waiting") self.skipWaiting();
  if (event.data?.type === "warm-cache") event.waitUntil(fillMedia());
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      await keepOlderMedia();
      const keys = await caches.keys();
      await Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key)));
      await self.clients.claim();
      // Photos and the meadow clip wait until the first screen is usable.
      await new Promise((resolve) => setTimeout(resolve, 1400));
      await fillMedia();
    })(),
  );
});

function storedResponse(source, blob) {
  const headers = new Headers(source.headers);
  headers.delete("content-encoding");
  headers.delete("content-length");
  headers.set("Content-Length", String(blob.size));
  return new Response(blob, { status: 200, statusText: "OK", headers });
}

async function putAll(cache, urls) {
  await Promise.all(urls.map(async (url) => {
    const fresh = await fetch(url, { cache: "reload" });
    if (!fresh.ok) throw new Error(url);
    const blob = await fresh.blob();
    await cache.put(url, storedResponse(fresh, blob));
  }));
}

async function eachLimited(items, limit, fn) {
  const queue = [...items];
  const workers = Array.from({ length: Math.min(limit, queue.length) }, async () => {
    while (queue.length) await fn(queue.shift());
  });
  await Promise.all(workers);
}

async function precachePhotos() {
  const cache = await caches.open(CACHE);
  let value;
  try {
    const response = await cache.match("/content/site.json");
    value = await response.json();
  } catch {
    return;
  }
  const urls = mainPhotoUrls(value).flatMap((url) => {
    if (!url.endsWith(".jpg")) return [];
    const { stem, half } = photoSet(url);
    // Tablets request AVIF first. WebP and JPEG stay on the server as fallbacks
    // and are stored if a browser actually asks for them.
    return [`${stem}.avif`, `${stem}-${half}.avif`];
  });
  await eachLimited(urls, PHOTO_AT_ONCE, async (url) => {
    try {
      if (await cache.match(url)) return;
      const fresh = await fetch(url);
      if (!fresh.ok) return;
      const blob = await fresh.blob();
      if (blob.size < 1000) return;
      await cache.put(url, storedResponse(fresh, blob));
    } catch {
      /* a missing photo should not block the rest */
    }
  });
}

async function keepOlderMedia() {
  const cache = await caches.open(CACHE);
  const keys = await caches.keys();
  for (const key of keys) {
    if (key === CACHE) continue;
    const old = await caches.open(key);
    for (const request of await old.keys()) {
      let path = "";
      try {
        path = new URL(request.url).pathname;
      } catch {
        continue;
      }
      const keep = path === VIDEO_PATH || path === VIDEO_WEBM || (path.startsWith("/horses/") && /\.(jpe?g|webp|avif)$/.test(path));
      if (!keep || (await cache.match(path))) continue;
      const hit = await old.match(request);
      if (hit) await cache.put(path, hit);
    }
  }
}

async function tellVideo() {
  const clients = await self.clients.matchAll({ includeUncontrolled: true });
  for (const client of clients) client.postMessage({ type: "video-cached" });
}

async function cacheVideo() {
  try {
    const cache = await caches.open(CACHE);
    let stored = false;
    for (const path of [VIDEO_WEBM, VIDEO_PATH]) {
      if (await cache.match(path)) {
        stored = true;
        continue;
      }
      const fresh = await fetch(path);
      if (!fresh.ok) continue;
      const blob = await fresh.blob();
      if (blob.size < 1000) continue;
      await cache.put(path, storedResponse(fresh, blob));
      videoBlobs.delete(path);
      stored = true;
    }
    if (stored) await tellVideo();
  } catch {
    /* the recording can arrive on the next visit */
  }
}

function fillMedia() {
  if (filling) return filling;
  filling = (async () => {
    try {
      await precachePhotos();
      await cacheVideo();
    } finally {
      filling = null;
    }
  })();
  return filling;
}

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname === "/sw.js") return;
  if (url.pathname === VIDEO_PATH || url.pathname === VIDEO_WEBM) {
    event.respondWith(rangedVideo(request, url.pathname));
    return;
  }
  if (url.pathname.endsWith(".mp4") || url.pathname.endsWith(".webm")) return;
  if (url.searchParams.has("opnieuw")) {
    event.respondWith(fetch(request).catch(() => missing(request)));
    return;
  }

  if (request.mode === "navigate") {
    event.respondWith(shellPage(request));
    return;
  }
  event.respondWith(cacheFirst(request));
});

function offlineDocument() {
  const html = `<!DOCTYPE html>
<html lang="nl-BE">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${product.homeTitle}</title>
  <style>
    body { margin: 0; background: #f3eee4; color: #1c1915; font: 18px/1.55 "Segoe UI", sans-serif; }
    main { max-width: 38rem; margin: 0 auto; padding: 2.2rem 1.2rem 3rem; }
    h1 { font-family: Georgia, serif; font-weight: 560; font-size: 2.1rem; line-height: 1.15; margin: 0.2rem 0 0.8rem; }
    p { margin: 0.6rem 0; }
    button { font: inherit; min-height: 3rem; margin-top: 0.8rem; padding: 0.55rem 1rem; border-radius: 0.85rem; border: 0; background: #243e32; color: #f3eee4; }
  </style>
</head>
<body>
  <main>
    <p>Naslagwerk</p>
    <h1>${product.homeTitle}</h1>
    <p>${shellCopy.swOffline}</p>
    <p>${shellCopy.offlineLoad}</p>
    <p><button type="button" onclick="location.reload()">${shellCopy.retry}</button></p>
    <p><a href="/">${shellCopy.toStart}</a></p>
  </main>
</body>
</html>`;
  return new Response(html, {
    status: 503,
    headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" },
  });
}

function missing(request) {
  const path = new URL(request.url).pathname;
  if (request.destination === "image" || /\.(jpe?g|webp|avif)$/.test(path)) {
    return new Response("", { status: 504, statusText: "offline" });
  }
  if (request.destination === "document" || request.mode === "navigate" || path.endsWith(".html") || path === "/") {
    return offlineDocument();
  }
  if (path.endsWith(".json")) {
    return new Response(JSON.stringify({ offline: true, bericht: shellCopy.offlineLoad }), {
      status: 504,
      headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
    });
  }
  return new Response(shellCopy.offlineLoad, {
    status: 504,
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
  });
}

function videoType(path) {
  return path.endsWith(".webm") ? "video/webm" : "video/mp4";
}

async function loadVideoBlob(path) {
  if (videoBlobs.has(path)) return videoBlobs.get(path);
  const cache = await caches.open(CACHE);
  let hit = await cache.match(path);
  if (!hit) {
    const fresh = await fetch(path);
    if (!fresh.ok) return null;
    const blob = await fresh.blob();
    await cache.put(path, storedResponse(fresh, blob));
    hit = new Response(blob, { status: 200, headers: { "Content-Type": videoType(path) } });
    await tellVideo();
    videoBlobs.set(path, blob);
    return blob;
  }
  const blob = await hit.blob();
  videoBlobs.set(path, blob);
  return blob;
}

async function rangedVideo(request, path) {
  let blob;
  try {
    blob = await loadVideoBlob(path);
  } catch {
    blob = null;
  }
  const type = videoType(path);
  if (!blob) return new Response("", { status: 504, statusText: "offline", headers: { "Content-Type": type } });
  const plan = videoRangePlan(blob.size, request.headers.get("range"));
  if (plan.status === 416) {
    return new Response(null, {
      status: 416,
      headers: {
        "Content-Type": type,
        "Content-Range": `bytes */${blob.size}`,
      },
    });
  }
  const slice = blob.slice(plan.start, plan.end + 1);
  const headers = {
    "Content-Type": blob.type || type,
    "Content-Length": String(slice.size),
    "Accept-Ranges": "bytes",
  };
  if (plan.status === 206) headers["Content-Range"] = `bytes ${plan.start}-${plan.end}/${plan.total}`;
  return new Response(slice, { status: plan.status, headers });
}

async function shellPage(request) {
  const cache = await caches.open(CACHE);
  const cached = (await cache.match("/index.html")) || (await cache.match("/"));
  if (cached) return cached;
  try {
    const fresh = await fetch(request);
    if (fresh.ok) {
      const blob = await fresh.blob();
      const stored = storedResponse(fresh, blob);
      await cache.put("/index.html", stored.clone());
      return stored;
    }
    return fresh;
  } catch {
    return offlineDocument();
  }
}

async function cacheFirst(request) {
  const cache = await caches.open(CACHE);
  const cached = await cache.match(request);
  if (cached) return cached;
  try {
    const fresh = await fetch(request);
    if (fresh.ok && !new URL(request.url).pathname.endsWith(".mp4")) {
      const blob = await fresh.blob();
      const stored = storedResponse(fresh, blob);
      await cache.put(request, stored.clone());
      return stored;
    }
    return fresh;
  } catch {
    return missing(request);
  }
}
