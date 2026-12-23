import { timingSafeEqual } from "node:crypto";
import type { Collection } from "mongodb";
import type { FamilyRecord } from "./childrenApi";
import { parseRobotId } from "./domain/family";

// Server-to-server only. Confirms which robot a family owns and which robot profile ID belongs to
// each child. Never reachable with a parent's browser session: the caller proves itself with a
// service token, and the robot/profile values come from the backend's own provisioning records.
// A client-reported robotId is never written here (see childrenApi).

const robotProfileId = /^[1-9][0-9]{0,9}$/; // the robot's uint32 profile ID in its decimal wire form
const MAX_PROFILE_ID = 4294967295;

function reply(status: number, body: object) {
  return Response.json(body, { status, headers: { "Cache-Control": "private, no-store" } });
}

function tokenMatches(header: string | null, expected: string) {
  const given = Buffer.from(header?.startsWith("Bearer ") ? header.slice(7) : "");
  const want = Buffer.from(expected);
  return given.length === want.length && timingSafeEqual(given, want);
}

export async function handleRobotPairing(
  request: Request,
  serviceToken: string | undefined,
  getFamilies: () => Promise<Collection<FamilyRecord>>,
) {
  if (!serviceToken) return reply(503, { error: "Robot pairing is not configured." });
  if (!tokenMatches(request.headers.get("authorization"), serviceToken)) {
    return reply(403, { code: "UNAUTHORIZED", error: "UNAUTHORIZED" });
  }
  if (request.method !== "POST") return reply(405, { error: "Method not allowed." });

  const body = await request.json().catch(() => null);
  const parentId = typeof body?.parentId === "string" && body.parentId ? body.parentId : null;
  const robotId = parseRobotId(body?.robotId);
  const links: unknown = body?.profiles;
  if (!parentId || !robotId || !Array.isArray(links) || links.length > 2) return reply(400, { error: "Invalid pairing request." });

  const wanted = new Map<string, string>();
  for (const link of links) {
    const childId = typeof link?.childId === "string" ? link.childId : "";
    const profileId = typeof link?.robotProfileId === "string" ? link.robotProfileId : "";
    if (!childId || !robotProfileId.test(profileId) || Number(profileId) > MAX_PROFILE_ID || wanted.has(childId)) {
      return reply(400, { error: "Invalid profile association." });
    }
    wanted.set(childId, profileId);
  }
  if (new Set(wanted.values()).size !== wanted.size) return reply(400, { error: "Invalid profile association." });

  try {
    const families = await getFamilies();
    const family = await families.findOne({ _id: parentId });
    if (!family) return reply(404, { error: "Family not found." });
    if (family.pairedRobotId && family.pairedRobotId !== robotId) return reply(409, { error: "Family is paired with another robot." });
    if (await families.findOne({ pairedRobotId: robotId, _id: { $ne: parentId } })) {
      return reply(409, { error: "Robot is paired with another family." });
    }

    const children = family.children.map(child => {
      const profileId = wanted.get(child.childId);
      return profileId ? { ...child, robotProfileId: profileId, robotRegistration: "confirmed" as const } : child;
    });
    if (children.filter(child => wanted.has(child.childId)).length !== wanted.size) {
      return reply(404, { error: "Unknown child." });
    }
    // Reserved and confirmed identities are stable; changing one needs a deliberate reset elsewhere.
    for (const child of family.children) {
      const profileId = wanted.get(child.childId);
      if (profileId && child.robotProfileId && child.robotProfileId !== profileId) {
        return reply(409, { error: "Child already has a reserved or confirmed robot profile." });
      }
    }
    const used = children.flatMap(c => c.robotProfileId ? [c.robotProfileId] : []);
    if (new Set(used).size !== used.length) return reply(409, { error: "Robot profile is already linked to another child." });

    const result = await families.updateOne(
      { _id: parentId, children: family.children, $or: [{ pairedRobotId: { $exists: false } }, { pairedRobotId: robotId }] },
      { $set: { pairedRobotId: robotId, children } },
    );
    if (!result.matchedCount) return reply(409, { error: "Family pairing or profiles changed. Reload and retry." });
    return reply(200, { robotId, children: children.map(({ childId, robotProfileId, robotRegistration }) => ({ childId, robotProfileId, robotRegistration })) });
  } catch {
    return reply(503, { error: "Couldn’t save the robot pairing. Please try again." });
  }
}
