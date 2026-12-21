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
      return respond(paired);
    }

    const input = parseChild(body);
    if (!input) return error("Enter a name of 1–14 characters and choose a card.", 400);
    const child: Child = { ...input, childId: crypto.randomUUID(), robotRegistration: "pending" };
    await families.updateOne(owner, { $setOnInsert: { children: [] } }, { upsert: true });
    const updated = await families.findOneAndUpdate(
      { ...owner, "children.card": { $ne: child.card }, "children.1": { $exists: false } },
      { $push: { children: child } },
      { returnDocument: "after" }
    );
    return updated ? respond(updated) : error("That card is already in use. Reload to see your profiles.", 409);
  } catch {
    return error("Couldn’t reach your profiles. Please try again.", 503);
  }
}

