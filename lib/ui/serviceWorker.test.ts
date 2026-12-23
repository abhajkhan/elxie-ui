import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";

type WorkerEvent = { waitUntil?: (p: Promise<unknown>) => void; request?: { url: string; method: string; mode: string; headers: Headers }; respondWith?: (p: Promise<unknown>) => void };
function worker(policy = "public, max-age=31536000, immutable") {
  const handlers = new Map<string, (event: WorkerEvent) => void>();
  const deleted: string[] = [], writes: string[] = [], precache: string[] = [];
  const cache = {
    addAll: async (items: string[]) => { precache.push(...items); },
    match: async (key: string | { url: string }) => key === "/elxie-offline.html" ? new Response("offline") : undefined,
    put: async (request: { url: string }) => { writes.push(request.url); },
  };
  let online = true;
  const fetch = async () => {
    if (!online) throw new Error("offline");
    return { ok: true, type: "basic", redirected: false, headers: new Headers({ "Content-Type": "application/javascript", "Cache-Control": policy }), clone: () => new Response("asset") };
  };
  runInNewContext(readFileSync("public/sw.js", "utf8"), {
    self: { location: { origin: "https://elxie.test" }, addEventListener: (type: string, fn: (event: WorkerEvent) => void) => handlers.set(type, fn) },
    caches: { open: async () => cache, keys: async () => ["robo-controller-v1", "elxie-public-v1", "elxie-public-v2", "elxie-public-v3", "elxie-public-v4", "unrelated"], delete: async (name: string) => { deleted.push(name); } },
    URL, Response, fetch,
  });
  function lifecycle(type: string) {
    let pending: Promise<unknown> | undefined;
    handlers.get(type)?.({ waitUntil: p => { pending = p; } });
    return pending;
  }
  function request(path: string, mode = "cors", headers = new Headers(), method = "GET") {
    let pending: Promise<unknown> | undefined;
    handlers.get("fetch")?.({ request: { url: new URL(path, "https://elxie.test").href, method, mode, headers }, respondWith: p => { pending = p; } });
    return pending;
  }
  return { lifecycle, request, deleted, writes, precache, goOffline: () => { online = false; } };
}
test("precache excludes protected pages and activation removes only owned caches", async () => {
  const w = worker(); await w.lifecycle("install"); await w.lifecycle("activate");
  assert.deepEqual(w.precache.sort(), ["/elxie-offline.html", "/brand/elxie-happy.svg", "/brand/elxie-192.png", "/brand/elxie-512.png", "/brand/elxie-apple.png", "/brand/elxie-maskable-512.png", "/brand/elxie-favicon-32.png", "/favicon.ico"].sort());
  assert.deepEqual(w.deleted.sort(), ["elxie-public-v1", "elxie-public-v2", "elxie-public-v3", "elxie-public-v4", "robo-controller-v1"].sort());
});
test("private and cross-origin requests bypass the cache", () => {
  const w = worker();
  for (const path of ["/api/robot/progress", "/__clerk/session", "/playground?_rsc=1", "/private.js", "https://other.test/brand/elxie-192.png"]) assert.equal(w.request(path), undefined);
  assert.equal(w.request("/_next/static/chunk.js", "cors", new Headers({ RSC: "1" })), undefined);
  assert.equal(w.request("/brand/elxie-192.png", "cors", new Headers({ Authorization: "Bearer example" })), undefined);
  assert.equal(w.request("/api/robot/progress", "cors", new Headers(), "POST"), undefined);
});
test("navigations never write to cache and offline uses generic fallback", async () => {
  const w = worker(); await w.request("/settings", "navigate");
  assert.deepEqual(w.writes, []); w.goOffline();
  const response = await w.request("/settings", "navigate") as Response;
  assert.equal(await response.text(), "offline");
});
test("public static chunks can be cached", async () => {
  const w = worker(); await w.request("/_next/static/chunks/app.js");
  assert.deepEqual(w.writes, ["https://elxie.test/_next/static/chunks/app.js"]);
});
test("development chunks are never cached across builds", async () => {
  const w = worker("no-cache, must-revalidate");
  await w.request("/_next/static/chunks/app.js");
  assert.deepEqual(w.writes, []);
});
