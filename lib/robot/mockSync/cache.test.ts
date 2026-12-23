import assert from "node:assert/strict";
import test from "node:test";
import { companionFixtureStorage, loadFixture, saveFixture, fixtureCacheKey } from "./cache";
import type { MissionCache } from "../../ble/missionSync";
import { fixtureRobotId } from "./bluetoothFixture";
import { mockRobotId, mockSource } from "./source";
import { pullFixture, type FixtureSnapshot } from "./snapshot";

// A transaction boundary double: puts stage data; only commit makes it visible.
function indexedDbDouble() {
  const saved = new Map<string, FixtureSnapshot>();
  let commit: (() => void) | undefined;
  let failNext = false;
  const db = {
    close() {},
    transaction(name: string, mode?: string) {
      assert.equal(name, "snapshots");
      const transaction = {
        oncomplete: () => {}, onabort: () => {}, onerror: () => {}, error: new Error("write aborted"),
        abort() { commit = undefined; queueMicrotask(() => transaction.onabort()); },
        objectStore(name: string) {
          assert.equal(name, "snapshots");
          return {
            get(key: string) {
              const request = { result: saved.get(key), onsuccess: () => {}, onerror: () => {} };
              queueMicrotask(() => request.onsuccess());
              return request;
            },
            put(snapshot: FixtureSnapshot) {
              assert.equal(mode, "readwrite");
              commit = () => {
                commit = undefined;
                if (failNext) { failNext = false; transaction.abort(); return; }
                saved.set(snapshot.robotId, structuredClone(snapshot));
                transaction.oncomplete();
              };
            },
          };
        },
      };
      return transaction;
    },
  };
  return {
    saved,
    commit() { assert.ok(commit, "write transaction staged"); commit(); },
    fail() { failNext = true; },
    factory: { open(name: string, version: number) {
      assert.equal(name, "elxie_mock_profile_sync_v1");
      assert.equal(version, 1);
      const request = { result: db, onsuccess: () => {}, onerror: () => {} };
      queueMicrotask(() => request.onsuccess());
      return request;
    } } as unknown as IDBFactory,
  };
}
const settle = () => new Promise<void>(resolve => setImmediate(resolve));

test("companion fixture cache commits atomically, isolates generations and rejects real/cloud records", async t => {
  const saved = new Map<string, MissionCache>();
  let finish: (() => void) | undefined;
  let abortNext = false;
  const factory = { open(name: string) {
    assert.equal(name, "elxie_companion_fixture_v1");
    const db = {
      close() {},
      transaction(store: string, mode?: string) {
        assert.equal(store, "missions");
        const tx = {
          oncomplete: () => {}, onabort: () => {}, onerror: () => {}, error: null,
          abort() { queueMicrotask(() => tx.onabort()); },
          objectStore() { return {
            get(key: string) {
              const req = { result: saved.get(key), onsuccess: () => {} };
              queueMicrotask(() => { req.onsuccess(); if (mode !== "readwrite") tx.oncomplete(); });
              return req;
            },
            put(value: MissionCache, key: string) {
              finish = () => {
                finish = undefined;
                if (abortNext) { abortNext = false; tx.abort(); }
                else { saved.set(key, structuredClone(value)); tx.oncomplete(); }
              };
            },
          }; },
        };
        return tx;
      },
    };
    const req = { result: db, onsuccess: () => {} };
    queueMicrotask(() => req.onsuccess());
    return req;
  } } as unknown as IDBFactory;
  const previous = Object.getOwnPropertyDescriptor(globalThis, "indexedDB");
  Object.defineProperty(globalThis, "indexedDB", { configurable: true, value: factory });
  t.after(() => { if (previous) Object.defineProperty(globalThis, "indexedDB", previous); else Reflect.deleteProperty(globalThis, "indexedDB"); });
  const cache = companionFixtureStorage();
  const initial: MissionCache = { view: { robotId: "4242001", generation: "1", throughRevision: "7", profiles: [] },
    pendingCloud: [], cloudPending: false };
  let completed = false;
  const write = cache.commit(initial, undefined).then(() => { completed = true; });
  await settle();
  assert.equal(completed, false);
  assert.equal(saved.size, 0);
  assert.ok(finish); finish();
  await write;
  assert.deepEqual(await cache.load(), initial);
  assert.equal(await companionFixtureStorage("2").load(), undefined);
  abortNext = true;
  const changed = { ...initial, view: { ...initial.view, throughRevision: "8" } };
  const failed = assert.rejects(cache.commit(changed, initial), /changed; retry/);
  await settle();
  assert.ok(finish); finish();
  await failed;
  assert.deepEqual(await cache.load(), initial);
  await assert.rejects(cache.commit(changed, undefined), /changed; retry/);
  await assert.rejects(cache.commit({ ...initial, cloudPending: true }, initial), /Only local/);
  await assert.rejects(cache.commit({ ...initial, view: { ...initial.view, robotId: "real" } }, initial), /Only local/);
  await assert.rejects(cache.commit({ ...initial, view: { ...initial.view, generation: "2" } }, initial), /Only local/);
});

test("fixture IndexedDB commits the complete snapshot before ack; abort and stale writes preserve it", async t => {
  const db = indexedDbDouble();
  const previous = Object.getOwnPropertyDescriptor(globalThis, "indexedDB");
  Object.defineProperty(globalThis, "indexedDB", { configurable: true, value: db.factory });
  t.after(() => { if (previous) Object.defineProperty(globalThis, "indexedDB", previous); else Reflect.deleteProperty(globalThis, "indexedDB"); });
  const source = mockSource({ getItem: () => null }, false);
  let acknowledgements = 0;
  source.acknowledgeReceipt = async () => { acknowledgements++; assert.equal(db.saved.get(mockRobotId)?.profiles.length, 2); };
  const pulling = pullFixture(source, { save: saveFixture });
  await settle();
  assert.equal(acknowledgements, 0);
  assert.equal(db.saved.size, 0);
  db.commit();
  const original = await pulling;
  assert.equal(acknowledgements, 1);
  assert.deepEqual(await loadFixture(), original);

  db.fail();
  const failed = pullFixture(source, { save: saveFixture });
  const rejected = assert.rejects(failed, /write aborted/);
  await settle();
  db.commit();
  await rejected;
  assert.equal(acknowledgements, 1);
  assert.deepEqual(await loadFixture(), original);
  await assert.rejects(saveFixture({ ...original, revision: "1" }), /newer fixture/);
  assert.deepEqual(await loadFixture(), original);

  const bluetooth = { ...original, robotId: fixtureRobotId };
  const writing = saveFixture(bluetooth);
  await settle();
  db.commit();
  await writing;
  assert.deepEqual(await loadFixture(fixtureRobotId), bluetooth);
  assert.deepEqual(await loadFixture(mockRobotId), original);
  assert.throws(() => fixtureCacheKey("real-companion"), /Only fixture/);
  await assert.rejects(saveFixture({ ...original, robotId: "real-companion" }), /Only fixture/);
});
