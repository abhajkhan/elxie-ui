import assert from "node:assert/strict";
import test from "node:test";
import type { Collection } from "mongodb";
import { handleChildrenRequest, type FamilyRecord } from "./childrenApi";

function request(method: string, body?: object, robotId?: string) {
  const url = new URL("https://app.test/api/children");
  if (robotId) url.searchParams.set("robotId", robotId);
  return new Request(url, { method,
    ...(body && { body: JSON.stringify(body), headers: { "Content-Type": "application/json" } }),
  });
}

test("no robot pairing is needed: any signed-in parent may reserve and confirm their own child's link on any robot", async () => {
  for (const pairedRobotId of [undefined, "different"]) {
    const db = linkDatabase(pairedRobotId);
    assert.equal((await patchLink(db, reserve)).status, 200);
    const reserved = db.read().children[0];
    assert.equal(reserved.robotRegistration, "pending");
    assert.equal(reserved.profileLink?.robotId, "paired");
    assert.equal((await patchLink(db, { action: "confirmLink", robotId: "paired", childId: "c1", linkId: "link-1",
      cardId: "physical-card-1", profileId: reserved.robotProfileId })).status, 200);
    assert.equal(db.read().children[0].robotRegistration, "confirmed");
    assert.equal(db.read().pairedRobotId, pairedRobotId);
  }
});

test("PATCH needs a robot ID for scoping and a child of the signed-in account; signed-out access stops before DB", async () => {
  const db = linkDatabase();
  assert.equal((await patchLink(db, { ...reserve, robotId: undefined })).status, 400);
  assert.equal((await patchLink(db, { ...reserve, robotId: "4242001" })).status, 400);
  assert.equal((await patchLink(db, { ...reserve, childId: "another-parents-child" })).status, 404);
  assert.equal(db.read().children[0].profileLink, undefined);
  const signedOut = await handleChildrenRequest(request("PATCH", reserve), null,
    async () => assert.fail("DB accessed without authentication"));
  assert.equal(signedOut.status, 401);
});

test("creation is scoped to a robot, keeps pending children separate, and enforces two slots", async () => {
  const db = linkDatabase();
  const create = (name: string, robotId?: string) => handleChildrenRequest(request("POST", {
    name, card: "A", robotId, rosterRobotId: "forged", pairedRobotId: "forged",
    robotProfileId: "101", robotRegistration: "confirmed",
  }), "parent", db.get);
  const get = (robotId: string) => handleChildrenRequest(request("GET", undefined, robotId), "parent", db.get);

  assert.equal((await create("No scope")).status, 400);
  assert.deepEqual(await (await get("robot-2")).json(), { robotId: "robot-2", children: [] });
  assert.equal((await create("Third", "paired")).status, 409);
  const result = await (await create("Maya", "robot-2")).json();
  assert.equal(result.robotId, "robot-2");
  assert.equal(result.children.length, 1);
  assert.equal(result.children[0].robotRegistration, "pending");
  assert.equal(result.children[0].rosterRobotId, "robot-2");
  assert.equal(result.children[0].robotProfileId, undefined);
  assert.equal(result.childId, result.children[0].childId);
  assert.notEqual(result.childId, "c1");
  assert.equal((await (await create("Maya", "robot-2")).json()).childId, result.childId);
  assert.equal((await patchLink(db, { ...reserve, childId: result.childId })).status, 404);

  const concurrent = await Promise.all([create("Leo", "robot-2"), create("A third child", "robot-2")]);
  assert.deepEqual(concurrent.map(response => response.status).sort(), [200, 409]);
  assert.equal((await (await get("robot-2")).json()).children.length, 2);
  assert.deepEqual((await (await get("paired")).json()).children.map((child: { childId: string }) => child.childId), ["c1", "c2"]);
});

test("legacy card links stay in their own rosters and unscoped drafts are kept out", async () => {
  const db = linkDatabase("legacy-pair", [
    { childId: "legacy-confirmed", name: "Maya", card: "A", robotRegistration: "confirmed", robotProfileId: "101" },
    { childId: "legacy-draft", name: "Unscoped", card: "B", robotRegistration: "pending" },
    { childId: "legacy-link", name: "Leo", card: "B", robotRegistration: "confirmed", robotProfileId: "202",
      profileLink: { robotId: "linked-robot", linkId: "5", cardId: "13", name: "Leo" } },
  ]);
  const get = async (robotId?: string) =>
    (await handleChildrenRequest(request("GET", undefined, robotId), "parent", db.get)).json();
  assert.deepEqual((await get()).children.map((child: { childId: string }) => child.childId), ["legacy-confirmed"]);
  assert.deepEqual((await get("linked-robot")).children.map((child: { childId: string }) => child.childId), ["legacy-link"]);
  assert.deepEqual((await get("fresh-robot")).children, []);
  assert.equal(db.read().children.length, 3);
});

// Models Mongo's conditional whole-document writes, including stale-read rejection.
function linkDatabase(pairedRobotId?: string, children: FamilyRecord["children"] = [
  { childId: "c1", name: "Maya", card: "A", rosterRobotId: "paired", robotRegistration: "pending" },
  { childId: "c2", name: "Leo", card: "B", rosterRobotId: "paired", robotRegistration: "pending" },
]) {
  let record: FamilyRecord = { _id: "parent", ...(pairedRobotId && { pairedRobotId }), children };
  let failWrite = false;
  let conflict = false;
  const collection = {
    async findOne() { return structuredClone(record); },
    async updateOne(filter: { children?: FamilyRecord["children"]; pairedRobotId?: string }, change: { $set?: Partial<FamilyRecord>; $setOnInsert?: Partial<FamilyRecord> }) {
      if (failWrite) throw new Error("DB unavailable");
      assert.equal("pairedRobotId" in filter, false);
      if (change.$setOnInsert) return { matchedCount: 1 };
      if (conflict || JSON.stringify(filter.children) !== JSON.stringify(record.children)) {
        return { matchedCount: 0 };
      }
      record = { ...record, ...structuredClone(change.$set) };
      return { matchedCount: 1 };
    },
  } as unknown as Collection<FamilyRecord>;
  return { get: async () => collection, read: () => structuredClone(record),
    fail: (value: boolean) => { failWrite = value; }, conflict: () => { conflict = true; } };
}
const reserve = { action: "reserveLink", robotId: "paired", childId: "c1", linkId: "link-1", cardId: "physical-card-1" };
async function patchLink(db: ReturnType<typeof linkDatabase>, body: object) {
  return handleChildrenRequest(request("PATCH", body), "parent", db.get);
}

test("reservation survives lost replies and restarts without enabling play or accepting a client profile ID", async () => {
  const db = linkDatabase();
  assert.equal((await patchLink(db, { ...reserve, profileId: "101", name: "forged", robotRegistration: "confirmed" })).status, 200);
  const first = db.read().children[0];
  assert.match(first.robotProfileId!, /^[1-9][0-9]*$/);
  assert.ok(Number(first.robotProfileId) <= 4294967295);
  assert.equal(first.profileLink?.name, "Maya");
  assert.equal(first.robotRegistration, "pending");
  // Simulate losing the reservation response and another tab trying to replace it.
  assert.equal((await patchLink(db, reserve)).status, 200);
  assert.equal((await patchLink(db, { ...reserve, linkId: "new-link" })).status, 200);
  assert.deepEqual(db.read().children[0], first);
  assert.equal((await patchLink(db, { ...reserve, cardId: "changed", previousLinkId: "link-1" })).status, 409);
  assert.equal((await patchLink(db, { ...reserve, linkId: "new-link", previousLinkId: "link-1" })).status, 200);
  assert.equal(db.read().children[0].robotProfileId, first.robotProfileId);
  assert.equal(db.read().children[0].profileLink?.linkId, "new-link");
  assert.equal(db.read().children[0].robotRegistration, "pending");
});

test("only an exact durable receipt confirms a reservation, and confirmation retries are idempotent", async () => {
  const db = linkDatabase();
  const confirm = { action: "confirmLink", robotId: "paired", childId: "c1", linkId: "link-1", cardId: "physical-card-1", profileId: "1" };
  assert.equal((await patchLink(db, confirm)).status, 409);
  await patchLink(db, reserve);
  confirm.profileId = db.read().children[0].robotProfileId!;
  for (const altered of [{ linkId: "wrong" }, { profileId: "0" }, { cardId: "other-card" }, { robotId: "other" }, { childId: "c2" }]) {
    const response = await patchLink(db, { ...confirm, ...altered });
    assert.ok(response.status === 404 || response.status === 409);
    assert.equal(db.read().children[0].robotRegistration, "pending");
  }
  // Firmware committed, but backend save failed. Reloading retains the identical commit tuple.
  db.fail(true);
  assert.equal((await patchLink(db, confirm)).status, 503);
  db.fail(false);
  assert.equal(db.read().children[0].robotRegistration, "pending");
  assert.equal((await patchLink(db, confirm)).status, 200);
  const confirmed = db.read();
  assert.equal(confirmed.children[0].robotRegistration, "confirmed");
  assert.equal((await patchLink(db, confirm)).status, 200);
  assert.deepEqual(db.read(), confirmed);
});

test("the robot decides card occupancy; profile IDs stay distinct; concurrent writes cannot overwrite newer children", async () => {
  const db = linkDatabase();
  await patchLink(db, reserve);
  // An uncertain reservation never blocks: a stale commit replay fails at the robot instead.
  assert.equal((await patchLink(db, { ...reserve, childId: "c2", linkId: "link-2", cardId: "second-card" })).status, 200);
  assert.notEqual(db.read().children[0].robotProfileId, db.read().children[1].robotProfileId);
  const before = db.read();
  db.conflict();
  assert.equal((await patchLink(db, { ...reserve, previousLinkId: "link-1", linkId: "replacement" })).status, 409);
  assert.equal((await patchLink(db, { ...reserve, action: "confirmLink", profileId: before.children[0].robotProfileId })).status, 409);
  assert.deepEqual(db.read(), before);
});

test("invalid link requests never create reservations", async () => {
  for (const altered of [{ linkId: "" }, { linkId: "x".repeat(37) }, { cardId: "x".repeat(65) }, { cardId: { $ne: "" } }, { cardId: "a\nb" }]) {
    const db = linkDatabase();
    assert.equal((await patchLink(db, { ...reserve, ...altered })).status, 400);
    assert.equal(db.read().children[0].profileLink, undefined);
  }
});


test("retrying child creation after a lost response returns the same child and preserves its reservation", async () => {
  const db = linkDatabase();
  await patchLink(db, reserve);
  const before = db.read();
  const response = await handleChildrenRequest(request("POST", { robotId: "paired", name: "  Maya ", card: "A" }), "parent", db.get);
  assert.equal(response.status, 200);
  assert.deepEqual((await response.json()).children, before.children);
  assert.deepEqual(db.read(), before);
  // Retrying the same name works even after both slots are allocated.
  assert.equal((await handleChildrenRequest(request("POST", { robotId: "paired", name: "Different", card: "A" }), "parent", db.get)).status, 409);
});

test("a robot card code sets the avatar, and an explicit relink of a confirmed child is pending until its receipt", async () => {
  const db = linkDatabase();
  await patchLink(db, { ...reserve, cardId: "13" });
  const first = db.read().children[0];
  assert.equal(first.card, "B");
  await patchLink(db, { action: "confirmLink", robotId: "paired", childId: "c1", linkId: "link-1", cardId: "13", profileId: first.robotProfileId });
  assert.equal(db.read().children[0].robotRegistration, "confirmed");
  // Even a valid prior link ID cannot move a child between robots.
  assert.equal((await patchLink(db, { ...reserve, robotId: "robot-2", linkId: "link-9", cardId: "12", previousLinkId: "link-1" })).status, 404);
  assert.equal(db.read().children[0].robotRegistration, "confirmed");
  assert.equal((await patchLink(db, { ...reserve, linkId: "link-9", cardId: "12", previousLinkId: "link-1" })).status, 200);
  const relinked = db.read().children[0];
  assert.equal(relinked.robotRegistration, "pending");
  assert.equal(relinked.robotProfileId, first.robotProfileId);
  assert.deepEqual(relinked.profileLink, { robotId: "paired", linkId: "link-9", cardId: "12", name: "Maya" });
  assert.equal(relinked.card, "A");
});
