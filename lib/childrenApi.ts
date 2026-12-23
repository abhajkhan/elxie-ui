import { randomInt } from "node:crypto";
import type { Collection } from "mongodb";
import { MAX_CHILDREN_PER_ROBOT, childRobotId, parseChild, parseRobotId, robotCards, type Child, type Family } from "./domain/family";
import { productionRobotId } from "./ble/missionSync";

// pairedRobotId: legacy service pairing. Kept for display only; never an authorization gate.
export type FamilyRecord = Family & { _id: string; pairedRobotId?: string };

function error(message: string, status: number) {
  return Response.json({ error: message }, { status });
}

function roster(family: FamilyRecord | null, robotId?: string) {
  return family && robotId ? family.children.filter(child => childRobotId(family, child) === robotId) : [];
}

function respond(family: FamilyRecord | null, robotId?: string, extra: object = {}) {
  return Response.json({ children: roster(family, robotId).slice(0, MAX_CHILDREN_PER_ROBOT), robotId, ...extra },
    { headers: { "Cache-Control": "private, no-store" } });
}

// Keep the per-robot rosters in the parent's existing document so legacy links and
// mission progress retain their IDs. Compare the roster snapshot on each write.
export async function handleChildrenRequest(
  request: Request,
  userId: string | null,
  getFamilies: () => Promise<Collection<FamilyRecord>>,
) {
  if (!userId) return error("Sign in again to access profiles.", 401);
  try {
    const families = await getFamilies();
    const owner = { _id: userId };
    if (request.method === "GET") {
      const requested = new URL(request.url).searchParams.get("robotId");
      const robotId = parseRobotId(requested);
      if (requested !== null && !productionRobotId(robotId)) return error("Invalid robot ID.", 400);
      const family = await families.findOne(owner);
      const defaultRobot = family?.children.map(child => childRobotId(family, child)).find(productionRobotId);
      return respond(family, robotId ?? defaultRobot);
    }

    const body = await request.json().catch(() => null);
    const robotId = parseRobotId(body?.robotId);
    if (!productionRobotId(robotId)) return error("Reconnect to ELXIE and try again.", 400);

    if (request.method === "POST") {
      const input = parseChild(body);
      if (!input) return error("Enter a name of 1–14 characters and choose a card.", 400);
      await families.updateOne(owner, { $setOnInsert: { children: [] } }, { upsert: true });
      const family = await families.findOne(owner);
      if (!family) return error("Couldn’t load the robot’s profiles.", 503);
      const children = roster(family, robotId);
      const existing = children.find(child => child.name === input.name);
      if (existing) return respond(family, robotId, { childId: existing.childId });
      if (children.length >= MAX_CHILDREN_PER_ROBOT) return error("This ELXIE already has two profiles.", 409);

      const child: Child = { ...input, childId: crypto.randomUUID(), rosterRobotId: robotId, robotRegistration: "pending" };
      const updated = [...family.children, child];
      const result = await families.updateOne({ ...owner, children: family.children }, { $set: { children: updated } });
      if (result.matchedCount) return respond({ ...family, children: updated }, robotId, { childId: child.childId });
      const latest = await families.findOne(owner);
      const retried = roster(latest, robotId).find(item => item.name === input.name);
      return retried ? respond(latest, robotId, { childId: retried.childId })
        : error("Profiles changed. Reload to see the profiles for this ELXIE.", 409);
    }

    const family = await families.findOne(owner);
    if (request.method === "PATCH") {
      if (!body.action) return respond(family, robotId);
      const child = roster(family, robotId).slice(0, MAX_CHILDREN_PER_ROBOT).find(child => child.childId === body.childId);
      if (!family || !child) return error("Unknown child.", 404);
      if (body.action === "reserveLink") {
        const validId = (value: unknown, max: number) => typeof value === "string" && value.length > 0 &&
          value.length <= max && !/\p{Cc}/u.test(value);
        if (!validId(body.linkId, 36) || !validId(body.cardId, 64)) return error("Invalid card link.", 400);
        // Never replace an uncertain or confirmed link implicitly. A fresh begin names the link it replaces.
        if (child.profileLink) {
          if (child.profileLink.linkId === body.linkId && child.profileLink.robotId === robotId) {
            return child.profileLink.cardId === body.cardId ? respond(family, robotId) : error("A link cannot change its card.", 409);
          }
          if (body.previousLinkId !== child.profileLink.linkId) return respond(family, robotId);
        } else if (child.robotRegistration === "confirmed" && body.previousLinkId !== undefined) {
          return respond(family, robotId);
        }
        let profileId = child.robotProfileId;
        if (profileId && family.children.some(other => other.childId !== child.childId && other.robotProfileId === profileId)) {
          return error("This profile identity is already reserved for another child.", 409);
        }
        while (!profileId) {
          const candidate = String(randomInt(1, 4294967296));
          if (!family.children.some(other => other.robotProfileId === candidate)) profileId = candidate;
        }
        // A new link is pending until the robot's exact receipt confirms it.
        const children = family.children.map(other => other.childId === child.childId ? {
          ...child, rosterRobotId: robotId, card: robotCards[body.cardId] ?? child.card, robotProfileId: profileId, robotRegistration: "pending" as const,
          profileLink: { robotId, linkId: body.linkId as string, cardId: body.cardId as string, name: child.name },
        } : other);
        const result = await families.updateOne({ ...owner, children: family.children }, { $set: { children } });
        if (!result.matchedCount) return error("Profiles changed. Reload and retry the link.", 409);
        return respond({ ...family, children }, robotId);
      }
      if (body.action === "confirmLink") {
        // The parent's report of the robot's durable receipt, not device authentication.
        const link = child.profileLink;
        if (!link || link.robotId !== robotId || body.linkId !== link.linkId ||
          body.profileId !== child.robotProfileId || body.cardId !== link.cardId) {
          return error("The robot reply does not match the reserved card link.", 409);
        }
        if (child.robotRegistration === "confirmed") return respond(family, robotId);
        const children = family.children.map(other => other.childId === child.childId
          ? { ...other, robotRegistration: "confirmed" as const } : other);
        const result = await families.updateOne({ ...owner, children: family.children }, { $set: { children } });
        if (!result.matchedCount) return error("Profiles changed. Reload and retry confirmation.", 409);
        return respond({ ...family, children }, robotId);
      }
      return error("Unknown profile action.", 400);
    }

    return error("Unsupported profile request.", 405);
  } catch {
    return error("Couldn’t reach your profiles. Please try again.", 503);
  }
}
