import assert from "node:assert/strict";
import test from "node:test";
import { missionStorage } from "./missionCache";
import type { MissionCache } from "./missionSync";

const empty: MissionCache = { view: { robotId: "robot", generation: "1", throughRevision: "0", profiles: [] }, pendingCloud: [], cloudPending: true };

test("production IndexedDB waits for strict transaction completion, isolates parents/robots, and rejects concurrent or aborted writes", async t => {
  const records = new Map<string, MissionCache>();
  let complete: (() => void) | undefined;
  let fail = false;
  const db = { close() {}, transaction(name: string, mode?: string, options?: object) {
    assert.equal(name, "progress");
    if (mode === "readwrite") assert.deepEqual(options, { durability: "strict" });
    let aborted = false;
    const tx = {
      oncomplete: () => {}, onerror: () => {}, onabort: () => {},
      abort() { aborted = true; queueMicrotask(() => tx.onabort()); },
      objectStore() { return {
        get(key: string) {
          const req = { result: structuredClone(records.get(key)), onsuccess: () => {} };
          queueMicrotask(() => { req.onsuccess(); if (!mode && !aborted) tx.oncomplete(); });
          return req;
        },
        put(next: MissionCache, key: string) {
          complete = () => {
            if (fail) { fail = false; tx.abort(); }
            else { records.set(key, structuredClone(next)); tx.oncomplete(); }
            complete = undefined;
          };
        },
      }; },
    };
    return tx;
  } };
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, "indexedDB");
  Object.defineProperty(globalThis, "indexedDB", { configurable: true, value: { open(name: string) {
    assert.equal(name, "elxie_production_missions_v1");
    const req = { result: db, onsuccess: () => {} }; queueMicrotask(() => req.onsuccess()); return req;
  } } });
  t.after(() => { if (descriptor) Object.defineProperty(globalThis, "indexedDB", descriptor); else Reflect.deleteProperty(globalThis, "indexedDB"); });
  const storage = missionStorage("parent", "robot");
  let resolved = false;
  const saving = storage.commit(empty, undefined).then(() => { resolved = true; });
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(resolved, false); assert.equal(records.size, 0);
  assert.ok(complete); complete(); await saving;
  assert.deepEqual(await storage.load(), empty);
  assert.equal(await missionStorage("other-parent", "robot").load(), undefined);
  assert.equal(await missionStorage("parent", "other-robot").load(), undefined);
  await assert.rejects(storage.commit({ ...empty, cloudPending: false }, undefined), /STORAGE_FAILURE/);
  fail = true;
  const aborted = storage.commit({ ...empty, cloudPending: false }, empty);
  const rejected = assert.rejects(aborted, /STORAGE_FAILURE/);
  await new Promise(resolve => setImmediate(resolve));
  assert.ok(complete); complete(); await rejected;
  assert.deepEqual(await storage.load(), empty);
});
