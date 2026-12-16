/* ELXIE PWA: cache public assets only; never cache authenticated HTML or RSC. */
const PREFIX = "elxie-public-";
const CACHE = PREFIX + "v5";
const OFFLINE = "/elxie-offline.html";
const PUBLIC = new Set([OFFLINE, "/brand/elxie-happy.svg", "/brand/elxie-192.png", "/brand/elxie-512.png", "/brand/elxie-apple.png", "/brand/elxie-maskable-512.png", "/brand/elxie-favicon-32.png", "/favicon.ico"]);

self.addEventListener("install", event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll([...PUBLIC])));
  // Do not skipWaiting: updates must not replace an active robot session.
});
self.addEventListener("activate", event => {
  event.waitUntil(caches.keys().then(names => Promise.all(names
    .filter(name => name === "robo-controller-v1" || (name.startsWith(PREFIX) && name !== CACHE))
    .map(name => caches.delete(name)))));
});
function isPublicAsset(url, request) {
  if (url.search || request.headers.has("RSC") || request.headers.has("Authorization")) return false;
  return PUBLIC.has(url.pathname) ||
    (url.pathname.startsWith("/_next/static/") && /\.(?:js|css|woff2?|ttf|png|jpe?g|webp|avif|svg|ico)$/.test(url.pathname));
}
async function navigate(request) {
  try { return await fetch(request); }
  catch {
    const cache = await caches.open(CACHE).catch(() => null);
    const fallback = await cache?.match(OFFLINE);
    return fallback || new Response("ELXIE is offline. Reconnect and try again.", { status: 503, headers: { "Content-Type": "text/plain; charset=utf-8" } });
  }
}
async function asset(request) {
  const cache = await caches.open(CACHE).catch(() => null);
  const hit = await cache?.match(request);
  if (hit) return hit;
  const response = await fetch(request);
  const policy = response.headers.get("Cache-Control") || "";
  const type = response.headers.get("Content-Type") || "";
  // Dev bundles can reuse URLs between builds. Only cache immutable Next assets.
  const nextAsset = new URL(request.url).pathname.startsWith("/_next/static/");
  if (nextAsset && !/\bimmutable\b/i.test(policy)) return response;
  if (cache && response.ok && response.type === "basic" && !response.redirected &&
      !/\b(private|no-store)\b/i.test(policy) && !/text\/html|text\/x-component/i.test(type)) {
    await cache.put(request, response.clone()).catch(() => {});
  }
  return response;
}
self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || url.pathname.startsWith("/api/") || url.pathname.startsWith("/__clerk/")) return;
  if (request.mode === "navigate") { event.respondWith(navigate(request)); return; }
  if (isPublicAsset(url, request)) event.respondWith(asset(request));
});
