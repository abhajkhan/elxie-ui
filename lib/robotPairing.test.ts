import assert from "node:assert/strict";
import test from "node:test";
import type { Collection } from "mongodb";
import type { FamilyRecord } from "./childrenApi";
import { handleRobotPairing } from "./robotPairing";
import { resolveActiveChild } from "./domain/family";

const TOKEN = "service-secret";
const kids = [
  { childId: "c1", name: "Maya", card: "A" as const, robotRegistration: "pending" as const },
  { childId: "c2", name: "Leo", card: "B" as const, robotRegistration: "pending" as const },
];

function database(records: FamilyRecord[], matchedCount = 1) {
  const writes: { filter: object; change: { $set: Partial<FamilyRecord> } }[] = [];
  const collection = {
    async findOne(filter: { _id?: string | { $ne: string }; pairedRobotId?: string }) {
      if (typeof filter._id === "string") return records.find(r => r._id === filter._id) ?? null;
      return records.find(r => r.pairedRobotId === filter.pairedRobotId && r._id !== (filter._id as { $ne: string } | undefined)?.$ne) ?? null;
    },
    async updateOne(filter: object, change: { $set: Partial<FamilyRecord> }) { writes.push({ filter, change }); return { matchedCount }; },
  } as unknown as Collection<FamilyRecord>;
  return { writes, get: async () => collection };
}
function post(body: object, token: string | null = TOKEN) {
  return new Request("https://app.test/api/robot-pairing", { method: "POST", body: JSON.stringify(body),
    headers: { "Content-Type": "application/json", ...(token && { Authorization: `Bearer ${token}` }) } });
}
const good = { parentId: "p", robotId: "4242", profiles: [{ childId: "c1", robotProfileId: "91" }] };

test("rejects missing, wrong or unconfigured service credentials before touching the database", async () => {
  const db = database([{ _id: "p", children: structuredClone(kids) }]);
  assert.equal((await handleRobotPairing(post(good, null), TOKEN, db.get)).status, 403);
  assert.equal((await handleRobotPairing(post(good, "nope"), TOKEN, db.get)).status, 403);
  assert.equal((await handleRobotPairing(post(good), undefined, db.get)).status, 503);
  assert.deepEqual(db.writes, []);
});

test("confirms robot pairing and child associations so the active profile resolves", async () => {
  const db = database([{ _id: "p", children: structuredClone(kids) }]);
  const response = await handleRobotPairing(post(good), TOKEN, db.get);
  assert.equal(response.status, 200);
  const { $set } = db.writes[0].change;
  assert.equal($set.pairedRobotId, "4242");
  const family = { robotId: "4242", children: $set.children! };
  assert.equal(resolveActiveChild(family, { robotId: "4242", activeProfileId: "91" })?.childId, "c1");
  assert.equal(resolveActiveChild(family, { robotId: "4242", activeProfileId: "92" }), null);
  assert.equal(resolveActiveChild(family, { robotId: "other", activeProfileId: "91" }), null);
});

test("rejects mismatched ownership and bad associations without writing", async () => {
  const db = database([
    { _id: "p", children: structuredClone(kids), pairedRobotId: "9" },
    { _id: "q", children: [], pairedRobotId: "4242" },
    { _id: "r", children: [{ ...kids[0], robotProfileId: "5", robotRegistration: "confirmed" }, kids[1]] },
  ]);
  assert.equal((await handleRobotPairing(post(good), TOKEN, db.get)).status, 409);                       // family paired elsewhere
  assert.equal((await handleRobotPairing(post({ ...good, parentId: "r" }), TOKEN, db.get)).status, 409); // robot owned by family q
  assert.equal((await handleRobotPairing(post({ ...good, parentId: "r", robotId: "7" }), TOKEN, db.get)).status, 409); // re-map confirmed child
  assert.equal((await handleRobotPairing(post({ ...good, parentId: "r", robotId: "7", profiles: [{ childId: "c2", robotProfileId: "5" }] }), TOKEN, db.get)).status, 409); // duplicate profile
  assert.equal((await handleRobotPairing(post({ ...good, parentId: "none" }), TOKEN, db.get)).status, 404);
  for (const profiles of [[{ childId: "c1", robotProfileId: "0" }], [{ childId: "c1", robotProfileId: "4294967296" }],
    [{ childId: "c1", robotProfileId: "91" }, { childId: "c2", robotProfileId: "91" }], [{ childId: "zz", robotProfileId: "91" }]]) {
    const status = (await handleRobotPairing(post({ ...good, parentId: "r", robotId: "7", profiles }), TOKEN, db.get)).status;
    assert.ok(status === 400 || status === 404);
  }
  assert.deepEqual(db.writes, []);
});


test("service provisioning cannot replace a reserved identity or race a newer profile write", async () => {
  const db = database([{ _id: "p", pairedRobotId: "4242", children: [
    { ...kids[0], robotProfileId: "90", profileLink: { robotId: "4242", linkId: "saved", cardId: "card", name: "Maya" } },
  ] }]);
  assert.equal((await handleRobotPairing(post(good), TOKEN, db.get)).status, 409);
  assert.equal(db.writes.length, 0);
  const response = await handleRobotPairing(post({ ...good, profiles: [{ childId: "c1", robotProfileId: "90" }] }), TOKEN, db.get);
  assert.equal(response.status, 200);
  assert.ok("children" in db.writes[0].filter);
});


test("service pairing returns a conflict when its conditional profile write loses a race", async () => {
  const db = database([{ _id: "p", pairedRobotId: "4242", children: structuredClone(kids) }], 0);
  assert.equal((await handleRobotPairing(post(good), TOKEN, db.get)).status, 409);
});
