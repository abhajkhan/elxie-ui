import assert from "node:assert/strict";
import test from "node:test";
import type { Collection } from "mongodb";
import { handleChildrenRequest, type FamilyRecord } from "./childrenApi";

function database(record: FamilyRecord | null) {
  const writes: object[] = [];
  const collection = {
    async findOne(filter: object) { assert.deepEqual(filter, { _id: "parent" }); return record; },
    async updateOne(_filter: object, change: object) { writes.push(change); },
    async findOneAndUpdate(_filter: object, change: { $push: { children: object } }) {
      writes.push(change);
      return { ...record, _id: "parent", children: [change.$push.children] };
    },
  } as unknown as Collection<FamilyRecord>;
  return { writes, get: async () => collection };
}
function request(method: string, body?: object) {
  return new Request("https://app.test/api/children", { method,
    ...(body && { body: JSON.stringify(body), headers: { "Content-Type": "application/json" } }),
  });
}

test("POST/PATCH deny robot preferences without trusted pairing and never write on mismatch", async () => {
  for (const pairedRobotId of [undefined, "different"]) {
    const db = database({ _id: "parent", children: [], robotId: "forged", pairedRobotId });
    for (const method of ["POST", "PATCH"]) {
      const response = await handleChildrenRequest(request(method, {
        name: "Maya", card: "A", robotId: "forged", pairedRobotId: "forged",
      }), "parent", db.get);
      assert.equal(response.status, 403);
      assert.deepEqual(await response.json(), { error: "UNAUTHORIZED", code: "UNAUTHORIZED" });
      assert.deepEqual(db.writes, []);
    }
    const response = await handleChildrenRequest(request("GET"), "parent", db.get);
    assert.equal((await response.json()).robotId, pairedRobotId);
    assert.equal(response.headers.get("Cache-Control"), "private, no-store");
  }
});

test("matching server pairing permits POST/PATCH without accepting ownership or physical links from clients", async () => {
  const db = database({ _id: "parent", children: [], pairedRobotId: "paired", robotId: "legacy" });
  const patch = await handleChildrenRequest(request("PATCH", { robotId: "paired" }), "parent", db.get);
  assert.equal(patch.status, 200);
  assert.equal((await patch.json()).robotId, "paired");
  assert.deepEqual(db.writes, []);
  const post = await handleChildrenRequest(request("POST", {
    name: "Maya", card: "A", robotId: "paired", pairedRobotId: "forged", robotProfileId: "101", robotRegistration: "confirmed",
  }), "parent", db.get);
  assert.equal(post.status, 200);
  const result = await post.json();
  assert.equal(result.robotId, "paired");
  assert.equal(result.children[0].robotRegistration, "pending");
  assert.equal(result.children[0].robotProfileId, undefined);
  assert.ok(db.writes.every(write => !JSON.stringify(write).includes("pairedRobotId")));
});

test("ordinary profile creation remains available without pairing; signed-out access stops before DB", async () => {
  const db = database(null);
  const response = await handleChildrenRequest(request("POST", { name: "Maya", card: "A" }), "parent", db.get);
  assert.equal(response.status, 200);
  assert.equal((await response.json()).robotId, undefined);
  const signedOut = await handleChildrenRequest(request("PATCH", { robotId: "paired" }), null,
    async () => assert.fail("DB accessed without authentication"));
  assert.equal(signedOut.status, 401);
});


// Models Mongo's conditional whole-document writes, including stale-read rejection.
function linkDatabase() {
  let record: FamilyRecord = { _id: "parent", pairedRobotId: "paired", children: [
    { childId: "c1", name: "Maya", card: "A", robotRegistration: "pending" },
    { childId: "c2", name: "Leo", card: "B", robotRegistration: "pending" },
  ] };
  let failWrite = false;
  let conflict = false;
  const collection = {
    async findOne() { return structuredClone(record); },
    async updateOne(filter: { children?: FamilyRecord["children"]; pairedRobotId?: string }, change: { $set: Partial<FamilyRecord> }) {
      if (failWrite) throw new Error("DB unavailable");
      if (conflict || filter.pairedRobotId !== record.pairedRobotId || JSON.stringify(filter.children) !== JSON.stringify(record.children)) {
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
    assert.ok(response.status === 403 || response.status === 409);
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

test("physical cards cannot be reserved twice, and concurrent writes cannot overwrite newer children", async () => {
  const db = linkDatabase();
  await patchLink(db, reserve);
  assert.equal((await patchLink(db, { ...reserve, childId: "c2", linkId: "link-2" })).status, 409);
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
  const response = await handleChildrenRequest(request("POST", { name: "  Maya ", card: "A" }), "parent", db.get);
  assert.equal(response.status, 200);
  assert.deepEqual((await response.json()).children, before.children);
  assert.deepEqual(db.read(), before);
  assert.equal((await handleChildrenRequest(request("POST", { name: "Different", card: "A" }), "parent", db.get)).status, 409);
});
