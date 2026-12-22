import { randomInt } from "node:crypto";
import type { Collection } from "mongodb";
import { MAX_CHILDREN, parseChild, parseRobotId, robotCards, type Child, type Family } from "./domain/family";
import { productionRobotId } from "./ble/missionSync";

// pairedRobotId: legacy service pairing. Kept for display only; never an authorization gate.
export type FamilyRecord = Family & { _id: string; pairedRobotId?: string };

function error(message: string, status: number) {
  return Response.json({ error: message }, { status });
}

function respond(family: FamilyRecord | null, extra: object = {}) {
  return Response.json({ children: family?.children ?? [], robotId: parseRobotId(family?.pairedRobotId) ?? undefined, ...extra },
    { headers: { "Cache-Control": "private, no-store" } });
}

// Each parent owns one small document; every write is conditional on the children read.
// A signed-in parent may link their own children on any robot. The robot ID only scopes a
// link; it is never proof of ownership, and no pairing is required. Child ownership is the
// signed-in account's document. The robot enforces its own two-slot limit.
export async function handleChildrenRequest(
  request: Request,
  userId: string | null,
  getFamilies: () => Promise<Collection<FamilyRecord>>,
) {
  if (!userId) return error("Sign in again to access profiles.", 401);
  try {
    const families = await getFamilies();
    const owner = { _id: userId };
    if (request.method === "GET") return respond(await families.findOne(owner));

    const body = await request.json().catch(() => null);
    const family = await families.findOne(owner);
    if (request.method === "PATCH") {
      const robotId = parseRobotId(body?.robotId);
      if (!robotId || !productionRobotId(robotId)) return error("Reconnect to ELXIE and try again.", 400);
      if (!body.action) return respond(family);
      const child = family?.children.find(child => child.childId === body.childId);
      if (!family || !child) return error("Unknown child.", 404);
      if (body.action === "reserveLink") {
        const validId = (value: unknown, max: number) => typeof value === "string" && value.length > 0 &&
          value.length <= max && !/\p{Cc}/u.test(value);
        if (!validId(body.linkId, 36) || !validId(body.cardId, 64)) return error("Invalid card link.", 400);
        // Never replace an uncertain or confirmed link implicitly. A fresh begin names the link it replaces.
        if (child.profileLink) {
          if (child.profileLink.linkId === body.linkId && child.profileLink.robotId === robotId) {
            return child.profileLink.cardId === body.cardId ? respond(family) : error("A link cannot change its card.", 409);
          }
          if (body.previousLinkId !== child.profileLink.linkId) return respond(family);
        } else if (child.robotRegistration === "confirmed" && body.previousLinkId !== undefined) {
          return respond(family);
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
          ...child, card: robotCards[body.cardId] ?? child.card, robotProfileId: profileId, robotRegistration: "pending" as const,
          profileLink: { robotId, linkId: body.linkId as string, cardId: body.cardId as string, name: child.name },
        } : other);
        const result = await families.updateOne({ ...owner, children: family.children }, { $set: { children } });
        if (!result.matchedCount) return error("Profiles changed. Reload and retry the link.", 409);
        return respond({ ...family, children });
      }
      if (body.action === "confirmLink") {
        // The parent's report of the robot's durable receipt, not device authentication.
        const link = child.profileLink;
        if (!link || link.robotId !== robotId || body.linkId !== link.linkId ||
          body.profileId !== child.robotProfileId || body.cardId !== link.cardId) {
          return error("The robot reply does not match the reserved card link.", 409);
        }
        if (child.robotRegistration === "confirmed") return respond(family);
        const children = family.children.map(other => other.childId === child.childId
          ? { ...other, robotRegistration: "confirmed" as const } : other);
        const result = await families.updateOne({ ...owner, children: family.children }, { $set: { children } });
        if (!result.matchedCount) return error("Profiles changed. Reload and retry confirmation.", 409);
        return respond({ ...family, children });
      }
      return error("Unknown profile action.", 400);
    }

    const input = parseChild(body);
    if (!input) return error("Enter a name of 1–14 characters and choose a card.", 400);
    // A retried create after a lost response returns the same child.
    const existing = family?.children.find(child => child.name === input.name);
    if (existing) return respond(family, { childId: existing.childId });
    if ((family?.children.length ?? 0) >= MAX_CHILDREN) return error(`A family can have up to ${MAX_CHILDREN} children.`, 409);
    const child: Child = { ...input, childId: crypto.randomUUID(), robotRegistration: "pending" };
    await families.updateOne(owner, { $setOnInsert: { children: [] } }, { upsert: true });
    const updated = await families.findOneAndUpdate(
      { ...owner, "children.name": { $ne: child.name }, [`children.${MAX_CHILDREN - 1}`]: { $exists: false } },
      { $push: { children: child } },
      { returnDocument: "after" }
    );
    if (updated) return respond(updated, { childId: child.childId });
    const latest = await families.findOne(owner);
    const retried = latest?.children.find(item => item.name === input.name);
    return retried ? respond(latest, { childId: retried.childId })
      : error("Profiles changed. Reload to see your children.", 409);
  } catch {
    return error("Couldn’t reach your profiles. Please try again.", 503);
  }
}
