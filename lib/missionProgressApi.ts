import type { Collection } from "mongodb";
import type { FamilyRecord } from "./childrenApi";
import { authorizedRobotId } from "./family";
import { canonicalMissionView, isMissionView, type MissionView } from "./ble/missionSync";

export type ProgressFamily = FamilyRecord & { missionProgress?: MissionView };
const reply = (data: object, status = 200) => Response.json(data, { status, headers: { "Cache-Control": "private, no-store" } });

/** Parent-reported robot receipt; device claim/session attestation remains deferred. */
export async function handleMissionProgress(request: Request, userId: string | null,
  getFamilies: () => Promise<Collection<ProgressFamily>>) {
  if (!userId) return reply({ error: "UNAUTHORIZED" }, 401);
  try {
    const families = await getFamilies();
    const family = await families.findOne({ _id: userId });
    if (request.method === "GET") {
      const robotId = new URL(request.url).searchParams.get("robotId");
      if (!robotId || !authorizedRobotId(family, robotId)) return reply({ error: "UNAUTHORIZED" }, 403);
      return reply({ view: family?.missionProgress?.robotId === robotId ? family.missionProgress : null });
    }
    const input: unknown = await request.json().catch(() => null);
    if (!isMissionView(input)) return reply({ error: "Invalid mission progress" }, 400);
    const view = canonicalMissionView(input);
    if (!authorizedRobotId(family, view.robotId)) return reply({ error: "UNAUTHORIZED" }, 403);
    if (view.profiles.some(p => !family!.children.some(c => c.robotRegistration === "confirmed" && c.robotProfileId === p.profileId))) {
      return reply({ error: "INVALID_PROFILE" }, 409);
    }
    const previous = family!.missionProgress;
    if (previous?.robotId === view.robotId) {
      if (BigInt(view.generation) < BigInt(previous.generation) || (view.generation === previous.generation &&
        (BigInt(view.throughRevision) < BigInt(previous.throughRevision) ||
        (view.throughRevision === previous.throughRevision && JSON.stringify(view) !== JSON.stringify(previous)) || previous.profiles.some(p => {
          const incoming = view.profiles.find(n => n.profileId === p.profileId);
          return incoming && (BigInt(incoming.revision) < BigInt(p.revision) ||
            (incoming.revision === p.revision && JSON.stringify(incoming) !== JSON.stringify(p)));
        })))) return reply({ error: "INVALID_STATE" }, 409);
    }
    // One conditional document replacement commits the roster and all child views together.
    // Replays do not increment stars, awards, attempts or usage history.
    const result = await families.updateOne({ _id: userId, pairedRobotId: view.robotId, children: family!.children,
      missionProgress: previous ?? { $exists: false } }, { $set: { missionProgress: view } },
    { writeConcern: { w: "majority", j: true } });
    if (!result.acknowledged || !result.matchedCount) return reply({ error: "INVALID_STATE" }, 409);
    return reply({ confirmed: view.profiles.map(p => ({ generation: view.generation, profileId: p.profileId, throughRevision: p.revision })) });
  } catch {
    return reply({ error: "STORAGE_FAILURE" }, 503);
  }
}
