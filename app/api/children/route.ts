import { auth } from "@clerk/nextjs/server";
import { getDatabase } from "@/lib/mongodb";
import { parseChild, parseRobotId, type Child, type Family } from "@/lib/family";

type FamilyRecord = Family & { _id: string };

function error(message: string, status: number) {
  return Response.json({ error: message }, { status });
}

function respond(family: Family | null) {
  return Response.json({ children: family?.children ?? [], robotId: family?.robotId },
    { headers: { "Cache-Control": "private, no-store" } });
}

// Each parent owns one small document. Both card slots are updated atomically.
// A reported device ID is a pairing preference, never proof of ownership.
async function handle(request: Request) {
  const { userId } = await auth();
  if (!userId) return error("Sign in again to access profiles.", 401);
  try {
    const families = (await getDatabase()).collection<FamilyRecord>("families");
    const owner = { _id: userId };
    if (request.method === "GET") return respond(await families.findOne(owner));

    const body = await request.json().catch(() => null);
    const robotId = parseRobotId(body?.robotId);
    if (request.method === "PATCH") {
      if (!robotId) return error("Reconnect to ELXIE and try again.", 400);
      const updated = await families.findOneAndUpdate(
        owner, { $set: { robotId } }, { returnDocument: "after" }
      );
      return updated ? respond(updated) : error("Save a profile first.", 409);
    }

    const input = parseChild(body);
    if (!input) return error("Enter a name of 1–14 characters and choose a card.", 400);
    const child: Child = { ...input, childId: crypto.randomUUID(), robotRegistration: "pending" };
    await families.updateOne(owner, { $setOnInsert: { children: [] } }, { upsert: true });
    const updated = await families.findOneAndUpdate(
      { ...owner, "children.card": { $ne: child.card }, "children.1": { $exists: false } },
      { $push: { children: child }, ...(robotId && { $set: { robotId } }) },
      { returnDocument: "after" }
    );
    return updated ? respond(updated) : error("That card is already in use. Reload to see your profiles.", 409);
  } catch {
    return error("Couldn’t reach your profiles. Please try again.", 503);
  }
}

export { handle as GET, handle as POST, handle as PATCH };
