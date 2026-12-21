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
