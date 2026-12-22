import type { Collection } from "mongodb";
import { sequentiallyUnlockedAdventures } from "../data/adventures";
import type { FamilyRecord } from "./childrenApi";
import { confirmedProfileIds } from "./domain/family";
import { canonicalMissionView, isMissionView, type MissionProfile, type MissionView } from "./ble/missionSync";

// missionProgress: legacy single-robot view, read-only fallback. robotProgress is keyed by robot ID.
export type ProgressFamily = FamilyRecord & { missionProgress?: MissionView; robotProgress?: Record<string, MissionView> };
const reply = (data: object, status = 200) => Response.json(data, { status, headers: { "Cache-Control": "private, no-store" } });
// Robot IDs become document keys: no dots, dollars or other path syntax.
const robotKey = (id: string | null): id is string => !!id && /^[A-Za-z0-9_-]{1,64}$/.test(id);

function stored(family: ProgressFamily | null, robotId: string) {
  return family?.robotProgress?.[robotId] ?? (family?.missionProgress?.robotId === robotId ? family.missionProgress : undefined);
}

function sameProfileRevision(previous: MissionProfile, incoming: MissionProfile) {
  if (previous.profileId !== incoming.profileId || previous.revision !== incoming.revision ||
    JSON.stringify(previous.missions) !== JSON.stringify(incoming.missions)) return false;
  // Updating firmware can change derived unlocks without a new mission receipt.
  const unlocks = JSON.stringify(incoming.unlockedAdventures);
  return unlocks === JSON.stringify(previous.unlockedAdventures) ||
    unlocks === JSON.stringify(sequentiallyUnlockedAdventures(incoming));
}

/**
 * Parent-reported robot receipt; device attestation remains deferred. No robot pairing is
 * required: the signed-in account may store progress only for its own confirmed children.
 * The robot ID scopes the stored view; it is not an ownership credential.
 */
export async function handleMissionProgress(request: Request, userId: string | null,
  getFamilies: () => Promise<Collection<ProgressFamily>>) {
  if (!userId) return reply({ error: "UNAUTHORIZED" }, 401);
  try {
    const families = await getFamilies();
    const family = await families.findOne({ _id: userId });
    if (request.method === "GET") {
      const robotId = new URL(request.url).searchParams.get("robotId");
      if (!robotKey(robotId)) return reply({ error: "Invalid robot ID" }, 400);
      const view = stored(family, robotId);
      if (!view || !family) return reply({ view: null });
      const own = confirmedProfileIds(family, robotId);
      return reply({ view: { ...view, profiles: view.profiles.filter(p => own.has(p.profileId)) } });
    }
    const input: unknown = await request.json().catch(() => null);
    if (!isMissionView(input) || !robotKey(input.robotId)) return reply({ error: "Invalid mission progress" }, 400);
    const view = canonicalMissionView(input);
    if (!family) return reply({ error: "INVALID_PROFILE" }, 409);
    const own = confirmedProfileIds(family, view.robotId);
    if (view.profiles.some(p => !own.has(p.profileId))) return reply({ error: "INVALID_PROFILE" }, 409);
    const previous = stored(family, view.robotId);
    if (previous) {
      if (BigInt(view.generation) < BigInt(previous.generation) || (view.generation === previous.generation &&
        (BigInt(view.throughRevision) < BigInt(previous.throughRevision) ||
        (view.throughRevision === previous.throughRevision && (view.profiles.length !== previous.profiles.length ||
          previous.profiles.some((profile, index) => !sameProfileRevision(profile, view.profiles[index])))) || previous.profiles.some(p => {
          const incoming = view.profiles.find(n => n.profileId === p.profileId);
          return incoming && (BigInt(incoming.revision) < BigInt(p.revision) ||
            (incoming.revision === p.revision && !sameProfileRevision(p, incoming)));
        })))) return reply({ error: "INVALID_STATE" }, 409);
    }
    // One conditional write per robot view, valid only against the roster that was checked.
    // Replays do not increment stars, awards, attempts or usage history.
    const field = `robotProgress.${view.robotId}`;
    const current = family.robotProgress?.[view.robotId];
    const result = await families.updateOne({ _id: userId, children: family.children,
      [field]: current ?? { $exists: false } }, { $set: { [field]: view } },
    { writeConcern: { w: "majority", j: true } });
    if (!result.acknowledged || !result.matchedCount) return reply({ error: "INVALID_STATE" }, 409);
    return reply({ confirmed: view.profiles.map(p => ({ generation: view.generation, profileId: p.profileId, throughRevision: p.revision })) });
  } catch {
    return reply({ error: "STORAGE_FAILURE" }, 503);
  }
}
