import { randomInt } from "node:crypto";
import type { Collection } from "mongodb";
import { authorizedRobotId, parseChild, parseRobotId, type Child, type Family } from "./family";

export type FamilyRecord = Family & { _id: string; pairedRobotId?: string };

function error(message: string, status: number) {
  return Response.json({ error: message }, { status });
}

function respond(family: FamilyRecord | null) {
  return Response.json({ children: family?.children ?? [], robotId: authorizedRobotId(family) ?? undefined },
    { headers: { "Cache-Control": "private, no-store" } });
}

// Each parent owns one small document. Both card slots are updated atomically.
// A reported device ID is a pairing preference, never proof of ownership.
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
    const robotId = parseRobotId(body?.robotId);
    if (body?.robotId !== undefined && !robotId) return error("Invalid robot ID.", 400);
    const paired = await families.findOne(owner);
    if ((robotId || request.method === "PATCH") && !authorizedRobotId(paired, robotId)) {
      return Response.json({ code: "UNAUTHORIZED", error: "UNAUTHORIZED" }, { status: 403 });
    }
    if (request.method === "PATCH") {
      if (!robotId) return error("Reconnect to ELXIE and try again.", 400);
      if (!body.action) return respond(paired);
      const child = paired!.children.find(child => child.childId === body.childId);
      if (!child) return error("Unknown child.", 404);
      if (body.action === "reserveLink") {
        if (child.robotRegistration === "confirmed") return respond(paired);
        const validId = (value: unknown, max: number) => typeof value === "string" && value.length > 0 &&
          value.length <= max && !/\p{Cc}/u.test(value);
        if (!validId(body.linkId, 36) || !validId(body.cardId, 64)) return error("Invalid card link.", 400);
        // Never replace an uncertain commit implicitly. A fresh begin is explicit and conditional.
        if (child.profileLink) {
          if (child.profileLink.linkId === body.linkId) {
            return child.profileLink.cardId === body.cardId ? respond(paired) : error("A link cannot change its physical card.", 409);
          }
          if (body.previousLinkId !== child.profileLink.linkId) return respond(paired);
        }
        if (paired!.children.some(other => other.childId !== child.childId && other.profileLink?.cardId === body.cardId)) {
          return error("This physical card is already reserved for another child.", 409);
        }
        let profileId = child.robotProfileId;
        if (profileId && paired!.children.some(other => other.childId !== child.childId && other.robotProfileId === profileId)) {
          return error("This profile identity is already reserved for another child.", 409);
        }
        while (!profileId) {
          const candidate = String(randomInt(1, 4294967296));
          if (!paired!.children.some(other => other.robotProfileId === candidate)) profileId = candidate;
        }
        const children = paired!.children.map(other => other.childId === child.childId ? {
          ...child, robotProfileId: profileId,
          profileLink: { robotId, linkId: body.linkId as string, cardId: body.cardId as string, name: child.name },
        } : other);
        const result = await families.updateOne({ ...owner, pairedRobotId: robotId, children: paired!.children }, { $set: { children } });
        if (!result.matchedCount) return error("Profiles changed. Reload and retry the link.", 409);
        return respond({ ...paired!, children });
      }
      if (body.action === "confirmLink") {
        // This is the parent's report of a durable robot receipt, not device authentication.
        // The deferred device authorization contract must eventually attest this receipt.
        const link = child.profileLink;
        if (!link || link.robotId !== robotId || body.linkId !== link.linkId ||
          body.profileId !== child.robotProfileId || body.cardId !== link.cardId) {
          return error("The robot reply does not match the reserved card link.", 409);
        }
        if (child.robotRegistration === "confirmed") return respond(paired);
        const children = paired!.children.map(other => other.childId === child.childId
          ? { ...other, robotRegistration: "confirmed" as const } : other);
        const result = await families.updateOne({ ...owner, pairedRobotId: robotId, children: paired!.children }, { $set: { children } });
        if (!result.matchedCount) return error("Profiles changed. Reload and retry confirmation.", 409);
        return respond({ ...paired!, children });
      }
      return error("Unknown profile action.", 400);
    }

    const input = parseChild(body);
    if (!input) return error("Enter a name of 1–14 characters and choose a card.", 400);
    const existing = paired?.children.find(child => child.card === input.card);
    if (existing) return existing.name === input.name ? respond(paired) : error("That card is already in use.", 409);
    const child: Child = { ...input, childId: crypto.randomUUID(), robotRegistration: "pending" };
    await families.updateOne(owner, { $setOnInsert: { children: [] } }, { upsert: true });
    const updated = await families.findOneAndUpdate(
      { ...owner, "children.card": { $ne: child.card }, "children.1": { $exists: false } },
      { $push: { children: child } },
      { returnDocument: "after" }
    );
    if (updated) return respond(updated);
    const latest = await families.findOne(owner);
    return latest?.children.some(child => child.card === input.card && child.name === input.name)
      ? respond(latest) : error("That card is already in use. Reload to see your profiles.", 409);
  } catch {
    return error("Couldn’t reach your profiles. Please try again.", 503);
  }
}

