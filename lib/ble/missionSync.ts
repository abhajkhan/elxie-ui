import { object, validFrame } from "./product";
import { BleError, bleErrorCode, ProductResponseError } from "./errors";
import type { ProductChannel } from "./productChannel";

export type Mission = {
  missionId: string; revision: string; bestStars: number;
  objectives: { completion: boolean; anotherApproach: boolean; bonus: boolean };
};
export type MissionProfile = {
  profileId: string; revision: string; unlockedAdventures: number[]; missions: Mission[];
};
export type MissionView = { robotId: string; generation: string; throughRevision: string; profiles: MissionProfile[] };
export type MissionCache = { view: MissionView; pendingCloud: string[]; cloudPending: boolean };
export interface MissionStorage {
  load(): Promise<MissionCache | undefined>;
  commit(next: MissionCache, previous: MissionCache | undefined): Promise<void>;
}
type Manifest = {
  syncId: string; generation: string; throughRevision: string;
  profiles: { profileId: string; mode: "snapshot" | "delta"; recordCount: number; unlockedAdventures: number[] }[];
};
type Page = { syncId: string; profileId: string; index: number; record: Mission };
export type CloudReceipt = { generation: string; profileId: string; throughRevision: string };
const uint64 = (v: unknown): v is string => typeof v === "string" && /^(0|[1-9][0-9]{0,19})$/.test(v)
  && BigInt(v) <= BigInt("18446744073709551615");
const response = (name: string, data: unknown) => validFrame({ v: 1, type: "res", id: "check", ok: true, data }, "robot", name);
const unique = (values: unknown[]) => new Set(values).size === values.length;
/** Store only contract fields, in stable order, so equivalent retries compare equally. */
export function canonicalMissionView(view: MissionView): MissionView {
  return { robotId: view.robotId, generation: view.generation, throughRevision: view.throughRevision,
    profiles: view.profiles.map(p => ({ profileId: p.profileId, revision: p.revision,
      unlockedAdventures: [...p.unlockedAdventures].sort((a, b) => a - b),
      missions: p.missions.map(m => ({ missionId: m.missionId, revision: m.revision, bestStars: m.bestStars,
        objectives: { completion: m.objectives.completion, anotherApproach: m.objectives.anotherApproach, bonus: m.objectives.bonus },
      })).sort((a, b) => a.missionId.localeCompare(b.missionId)),
    })).sort((a, b) => a.profileId.localeCompare(b.profileId)) };
}
export function productionRobotId(id: unknown): id is string {
  return typeof id === "string" && id.length > 0 && id.length <= 128 &&
    id !== "4242001" && id !== "fictional-profile-robot";
}

/** Reuse the packaged wire schema for backend and disk validation as well as BLE. */
export function isMissionView(value: unknown): value is MissionView {
  return validateMissionView(value, productionRobotId);
}

/** Synthetic views can only be loaded by the isolated companion fixture cache. */
export function isFixtureMissionView(value: unknown): value is MissionView {
  return validateMissionView(value, id => id === "4242001");
}

function validateMissionView(value: unknown, validRobot: (id: unknown) => boolean): value is MissionView {
  if (!object(value) || !validRobot(value.robotId) || !uint64(value.generation) || !uint64(value.throughRevision) ||
      !Array.isArray(value.profiles) || value.profiles.length > 2) return false;
  const profiles = value.profiles;
  return profiles.every(p => object(p) && uint64(p.revision) && p.revision === value.throughRevision && Array.isArray(p.missions) && p.missions.length <= 65535 &&
    response("sync.begin", { syncId: "check", generation: value.generation, throughRevision: p.revision,
      profiles: [{ profileId: p.profileId, mode: "snapshot", recordCount: p.missions.length, unlockedAdventures: p.unlockedAdventures }] }) &&
    unique(p.unlockedAdventures as number[]) && unique(p.missions.map(m => m?.missionId)) &&
    p.missions.every(m => response("sync.page", { syncId: "check", profileId: p.profileId, index: 0, record: m }) &&
      BigInt(m.revision) <= BigInt(p.revision as string))) && unique(profiles.map(p => p.profileId));
}

export function missionSyncError(error: unknown) {
  switch (bleErrorCode(error)) {
    case "INVALID_PROFILE": return "ELXIE’s linked profiles changed. Check the family links and retry progress sync.";
    case "TRANSFER_EXPIRED": return "The progress transfer expired. Retry to start a new transfer.";
    case "STORAGE_FAILURE": return "Progress could not be saved. The last complete view is kept; free storage and retry.";
    case "INVALID_STATE": return "ELXIE’s progress state changed. Retry to start a new transfer.";
    case "UNAUTHORIZED": return "Device authorization is required before progress can sync.";
    default: return error instanceof Error ? error.message : "Progress sync failed. Reconnect and retry.";
  }
}

/** Child IDs the app may keep; others are paged and discarded. */
export type ProfileFilter = (profileId: string) => boolean;
const keepAll: ProfileFilter = () => true;

/**
 * Each run pages every manifest record (the wire transfer completes as required), then commits
 * once and finishes. Only records for `keep` profiles (the signed-in account's confirmed children)
 * are persisted and queued for upload; unmatched records never reach the cache or the queue.
 * This filter governs app storage and upload only. It is not BLE access control: the firmware
 * still sends its whole roster to any connected client.
 */
export async function pullMissions(channel: Pick<ProductChannel, "request">, robotId: string, storage: MissionStorage,
  current: () => boolean = () => true, keep: ProfileFilter = keepAll): Promise<MissionCache> {
  if (!productionRobotId(robotId)) throw new ProductResponseError("INVALID_PROFILE", false);
  return pullMissionView(channel, robotId, storage, current, false, keep);
}

/** Same paging/commit/finish flow, fixed synthetic identity, no upload queue. */
export function pullFixtureMissions(channel: Pick<ProductChannel, "request">, storage: MissionStorage,
  current: () => boolean = () => true) {
  return pullMissionView(channel, "4242001", storage, current, true, keepAll);
}

async function pullMissionView(channel: Pick<ProductChannel, "request">, robotId: string, storage: MissionStorage,
  current: () => boolean, fixture: boolean, keep: ProfileFilter): Promise<MissionCache> {
  const check = () => { if (!current()) throw new BleError("DISCONNECTED", "Progress transfer interrupted. Reconnect and retry."); };
  const saved = await storage.load();
  check();
  if (saved && (!(fixture ? isFixtureMissionView(saved.view) : isMissionView(saved.view)) || saved.view.robotId !== robotId))
    throw new ProductResponseError("STORAGE_FAILURE", true);
  // Cursors only for kept children: the robot sends a snapshot for any child without one.
  let cached = saved?.view.robotId === robotId
    ? { ...saved.view, profiles: saved.view.profiles.filter(p => keep(p.profileId)) } : undefined;
  async function begin() {
    return channel.request<Manifest>("sync.begin", {
      generation: cached?.generation ?? null,
      cursors: cached?.profiles.map(p => ({ profileId: p.profileId, revision: p.revision })) ?? [],
    });
  }
  let manifest: Manifest;
  try { manifest = await begin(); }
  catch (error) {
    // A removed roster member can invalidate a cached cursor. Rediscover the roster.
    if (bleErrorCode(error) !== "INVALID_PROFILE" || !cached) throw error;
    check();
    cached = undefined;
    manifest = await begin();
  }
  check();
  if (!response("sync.begin", manifest) || !unique(manifest.profiles.map(p => p.profileId)) ||
    (saved && BigInt(manifest.generation) < BigInt(saved.view.generation))) throw new BleError("INVALID_RESPONSE", "Invalid progress manifest");
  const profiles: MissionProfile[] = [];
  for (const entry of manifest.profiles) {
    const previous = cached?.generation === manifest.generation ? cached.profiles.find(p => p.profileId === entry.profileId) : undefined;
    if (!unique(entry.unlockedAdventures) || (entry.mode === "delta" && (!previous || BigInt(previous.revision) > BigInt(manifest.throughRevision)))) {
      throw new BleError("INVALID_RESPONSE", "Progress reset requires a snapshot");
    }
    const missions = new Map((entry.mode === "delta" ? previous!.missions : []).map(m => [m.missionId, m]));
    const seen = new Set<string>();
    for (let index = 0; index < entry.recordCount; index++) {
      check();
      const page = await channel.request<Page>("sync.page", { syncId: manifest.syncId, profileId: entry.profileId, index });
      check();
      if (!response("sync.page", page) || page.syncId !== manifest.syncId || page.profileId !== entry.profileId || page.index !== index ||
        seen.has(page.record.missionId) || BigInt(page.record.revision) > BigInt(manifest.throughRevision) ||
        (entry.mode === "delta" && BigInt(page.record.revision) <= BigInt(previous!.revision))) {
        throw new BleError("INVALID_RESPONSE", "Invalid progress page");
      }
      seen.add(page.record.missionId);
      missions.set(page.record.missionId, page.record);
    }
    if (!keep(entry.profileId)) continue;  // paged to complete the transfer, never stored
    profiles.push({ profileId: entry.profileId, revision: manifest.throughRevision,
      unlockedAdventures: entry.unlockedAdventures, missions: [...missions.values()] });
  }
  const next: MissionCache = { view: canonicalMissionView({ robotId, generation: manifest.generation, throughRevision: manifest.throughRevision, profiles }),
    pendingCloud: fixture ? [] : profiles.map(p => p.profileId), cloudPending: !fixture };
  check();
  await storage.commit(next, saved);
  check();
  await channel.request("sync.finish", { syncId: manifest.syncId });
  return next;
}

/** Pending uploads survive offline errors, lost acknowledgements and reconnects. */
export async function flushMissionCloud(channel: Pick<ProductChannel, "request">, storage: MissionStorage,
  upload: (view: MissionView) => Promise<CloudReceipt[]>, current: () => boolean = () => true, keep: ProfileFilter = keepAll) {
  const saved = await storage.load();
  if (!saved?.cloudPending || !current()) return;
  if (!isMissionView(saved.view)) throw new ProductResponseError("INVALID_PROFILE", false);
  // Upload and acknowledge only children that still belong to this account.
  const uploading = saved.pendingCloud.filter(keep);
  const view = { ...saved.view, profiles: saved.view.profiles.filter(p => keep(p.profileId)) };
  if (saved.pendingCloud.length && !uploading.length) return;  // an empty roster still records removal
  const receipts = await upload(view);
  if (!current()) return;
  const pending = new Set(saved.pendingCloud);
  for (const id of uploading) {
    const profile = saved.view.profiles.find(p => p.profileId === id)!;
    const expected = { generation: saved.view.generation, profileId: id, throughRevision: profile.revision };
    if (!receipts.some(r => r.generation === expected.generation && r.profileId === id && r.throughRevision === profile.revision)) {
      throw new Error("Backend did not confirm this child’s progress. Upload will retry.");
    }
    if (!current()) return;
    const ack = await channel.request<CloudReceipt>("sync.ackCloud", expected);
    if (ack.generation !== expected.generation || ack.profileId !== id || ack.throughRevision !== profile.revision) {
      throw new BleError("INVALID_RESPONSE", "Cloud acknowledgement did not match the confirmed progress");
    }
    pending.delete(id);
  }
  if (current()) await storage.commit({ ...saved, pendingCloud: [...pending], cloudPending: pending.size > 0 }, saved);
}

export async function uploadMissionView(view: MissionView): Promise<CloudReceipt[]> {
  const res = await fetch("/api/robot/progress", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(view) });
  if (!res.ok) throw new Error("Progress saved on this device. Cloud upload will retry when the connection and family links are available.");
  const data = await res.json();
  if (!Array.isArray(data.confirmed)) throw new Error("Missing durable cloud confirmation");
  return data.confirmed;
}
