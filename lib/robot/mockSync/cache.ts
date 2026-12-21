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
