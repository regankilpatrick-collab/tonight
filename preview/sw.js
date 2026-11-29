/* Tonight service worker, build 2026.11.29-2042-1f88b8. Written by publish/build.js — do not edit by hand.
   The same file serves live (…/tonight/) and preview (…/tonight/preview/). Each
   works out which it is from its own scope and keeps its own cache, so the two
   never share or clear each other's offline copy. */
const VERSION = "2026.11.29-2042-1f88b8";
const FILES = ["index.html","manifest.webmanifest","schibsted-grotesk.woff2","icon-180.png","icon-192.png","icon-512.png","icon-maskable-192.png","icon-maskable-512.png"];
const SCOPE = self.registration.scope;
const PATH = new URL(SCOPE).pathname;
const CHANNEL = /\/preview\/$/.test(PATH) ? "preview" : "live";
const PREFIX = "tonight-" + CHANNEL + "-";
const CACHE = PREFIX + VERSION;
const PREVIEW = PATH + "preview/";        /* live leaves the preview's addresses alone */
const at = f => new URL(f, SCOPE).href;

self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    for(const f of FILES){
      const res = await fetch(new Request(at(f), {cache: "reload"}));
      if(!res.ok) throw new Error(f + " answered " + res.status);
      /* Never cache a page from a different build (a half-finished deploy). */
      if(f === "index.html" && !(await res.clone().text()).includes(VERSION)) throw new Error("index.html is not build " + VERSION);
      await cache.put(at(f), res);
    }
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    for(const k of await caches.keys()) if(k.startsWith(PREFIX) && k !== CACHE) await caches.delete(k);
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", event => {
  const req = event.request;
  if(req.method !== "GET") return;
  const url = new URL(req.url);
  if(url.origin !== self.location.origin || !url.pathname.startsWith(PATH)) return;
  if(CHANNEL === "live" && (url.pathname.startsWith(PREVIEW) || url.pathname + "/" === PREVIEW)) return;
  if(url.pathname.endsWith("/version.json")) return;           /* always the network */
  if(req.mode === "navigate"){
    event.respondWith(caches.open(CACHE).then(c => c.match(at("index.html"))).then(r => r || fetch(req)));
    return;
  }
  event.respondWith(caches.open(CACHE).then(c => c.match(req, {ignoreSearch: true})).then(r => r || fetch(req)));
});
