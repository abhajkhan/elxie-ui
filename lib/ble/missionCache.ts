import { isMissionView, productionRobotId, type MissionCache, type MissionStorage } from "./missionSync";
import { ProductResponseError } from "./errors";

const storeName = "progress";
function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("elxie_production_missions_v1", 1);
    request.onupgradeneeded = () => request.result.createObjectStore(storeName);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

/** Parent and robot scoped; completely separate from cardless fixture storage. */
export function missionStorage(parentId: string, robotId: string): MissionStorage {
  if (!parentId || !productionRobotId(robotId)) throw new ProductResponseError("INVALID_PROFILE", false);
  const key = JSON.stringify([parentId, robotId]);
  return {
    async load() {
      const db = await open();
      try {
        return await new Promise<MissionCache | undefined>((resolve, reject) => {
          const tx = db.transaction(storeName);
          const req = tx.objectStore(storeName).get(key);
          tx.oncomplete = () => {
            const data = req.result;
            if (data && (!isMissionView(data.view) || data.view.robotId !== robotId || typeof data.cloudPending !== "boolean" || !Array.isArray(data.pendingCloud) ||
              !data.pendingCloud.every((id: unknown) => data.view.profiles.some((p: { profileId: string }) => p.profileId === id)))) {
              reject(new ProductResponseError("STORAGE_FAILURE", true));
            } else resolve(data);
          };
          tx.onabort = tx.onerror = () => reject(new ProductResponseError("STORAGE_FAILURE", true));
        });
      } finally { db.close(); }
    },
    async commit(next, previous) {
      if (!isMissionView(next.view) || next.view.robotId !== robotId) throw new ProductResponseError("STORAGE_FAILURE", true);
      const db = await open();
      try {
        await new Promise<void>((resolve, reject) => {
          // Completion, rather than request success, is the durable commit boundary.
          const tx = db.transaction(storeName, "readwrite", { durability: "strict" });
          const store = tx.objectStore(storeName);
          const req = store.get(key);
          req.onsuccess = () => {
            if (JSON.stringify(req.result) !== JSON.stringify(previous)) tx.abort();
            else store.put(next, key);
          };
          tx.oncomplete = () => resolve();
          tx.onabort = tx.onerror = () => reject(new ProductResponseError("STORAGE_FAILURE", true));
        });
      } finally { db.close(); }
    },
  };
}
