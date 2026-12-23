import { isFixtureMissionView, type MissionCache, type MissionStorage } from "../../ble/missionSync";
import { isOlder, type FixtureSnapshot } from "./snapshot";
import { fixtureRobotId } from "./bluetoothFixture";
import { mockRobotId } from "./source";

const storeName = "snapshots";

export function fixtureCacheKey(robotId: string) {
  if (robotId !== mockRobotId && robotId !== fixtureRobotId) throw new Error("Only fixture snapshots belong in the fixture cache.");
  return robotId;
}

function openCache(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("elxie_mock_profile_sync_v1", 1);
    request.onupgradeneeded = () => request.result.createObjectStore(storeName, { keyPath: "robotId" });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function loadFixture(robotId = mockRobotId): Promise<FixtureSnapshot | undefined> {
  fixtureCacheKey(robotId);
  const db = await openCache();
  try {
    return await new Promise((resolve, reject) => {
      const request = db.transaction(storeName).objectStore(storeName).get(robotId);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  } finally {
    db.close();
  }
}

export async function saveFixture(snapshot: FixtureSnapshot): Promise<void> {
  fixtureCacheKey(snapshot.robotId);
  const db = await openCache();
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = db.transaction(storeName, "readwrite");
      const store = transaction.objectStore(storeName);
      const request = store.get(snapshot.robotId);
      let conflict = false;
      request.onsuccess = () => {
        if (request.result && isOlder(snapshot, request.result)) {
          conflict = true;
          transaction.abort();
        } else {
          store.put(snapshot);
        }
      };
      transaction.onerror = () => reject(transaction.error);
      transaction.oncomplete = () => resolve();
      transaction.onabort = () => reject(conflict
        ? new Error("Another sync already saved a newer fixture snapshot. Sync again.")
        : transaction.error);
    });
  } finally {
    db.close();
  }
}


/** Companion fixture data never enters the production mission database or cloud queue. */
export function companionFixtureStorage(generation = "1"): MissionStorage {
  const key = JSON.stringify(["4242001", generation]);
  function open(): Promise<IDBDatabase> {
    return new Promise((resolve, reject) => {
      const req = indexedDB.open("elxie_companion_fixture_v1", 1);
      req.onupgradeneeded = () => req.result.createObjectStore("missions");
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }
  function valid(data: MissionCache | undefined) {
    return !data || (isFixtureMissionView(data.view) && data.view.generation === generation && data.cloudPending === false &&
      Array.isArray(data.pendingCloud) && data.pendingCloud.length === 0);
  }
  return {
    async load() {
      const db = await open();
      try {
        return await new Promise<MissionCache | undefined>((resolve, reject) => {
          const tx = db.transaction("missions");
          const req = tx.objectStore("missions").get(key);
          tx.oncomplete = () => valid(req.result) ? resolve(req.result) : reject(new Error("Invalid companion fixture cache."));
          tx.onabort = tx.onerror = () => reject(tx.error ?? new Error("Could not read fixture cache."));
        });
      } finally { db.close(); }
    },
    async commit(next, previous) {
      if (!valid(next)) throw new Error("Only local companion fixture progress belongs in this cache.");
      const db = await open();
      try {
        await new Promise<void>((resolve, reject) => {
          const tx = db.transaction("missions", "readwrite", { durability: "strict" });
          const store = tx.objectStore("missions");
          const req = store.get(key);
          req.onsuccess = () => {
            if (JSON.stringify(req.result) !== JSON.stringify(previous)) tx.abort();
            else store.put(next, key);
          };
          tx.oncomplete = () => resolve();
          tx.onabort = tx.onerror = () => reject(tx.error ?? new Error("Companion fixture cache changed; retry sync."));
        });
      } finally { db.close(); }
    },
  };
}
