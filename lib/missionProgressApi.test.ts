import assert from "node:assert/strict";
import test from "node:test";
import type { Collection } from "mongodb";
import { handleMissionProgress, type ProgressFamily } from "./missionProgressApi";
import type { MissionView } from "./ble/missionSync";

const view = (revision = "9007199254740993", generation = "2"): MissionView => ({ robotId: "robot", generation, throughRevision: revision, profiles: [
  { profileId: "101", revision, unlockedAdventures: [1], missions: [{ missionId: "1.1", revision, bestStars: 3,
    objectives: { completion: false, anotherApproach: true, bonus: false } }] },
  { profileId: "202", revision, unlockedAdventures: [], missions: [] },
] });
function database() {
  const record: ProgressFamily = { _id: "parent", pairedRobotId: "robot", children: [
    { childId: "a", card: "A", name: "Maya", robotProfileId: "101", robotRegistration: "confirmed" },
    { childId: "b", card: "B", name: "Arun", robotProfileId: "202", robotRegistration: "confirmed" },
  ] };
  let fail = false; let conflict = false; let writes = 0;
  const collection = {
    async findOne(filter: object) { assert.deepEqual(filter, { _id: "parent" }); return structuredClone(record); },
    async updateOne(filter: Record<string, unknown>, change: { $set: { missionProgress: MissionView } }, options: object) {
      assert.deepEqual(options, { writeConcern: { w: "majority", j: true } });
      assert.deepEqual(filter.children, record.children);
      assert.deepEqual(filter.missionProgress, record.missionProgress ?? { $exists: false });
      if (fail) throw new Error("disk failure");
      if (conflict) return { acknowledged: true, matchedCount: 0 };
      record.missionProgress = structuredClone(change.$set.missionProgress);
      writes++;
      return { acknowledged: true, matchedCount: 1 };
    },
  } as unknown as Collection<ProgressFamily>;
  return { get: async () => collection, get record() { return record; }, get writes() { return writes; },
    fail() { fail = true; }, conflict() { conflict = true; } };
}
const request = (payload?: unknown) => new Request("https://app.test/api/robot/progress?robotId=robot", payload === undefined ? {} : {
  method: "POST", body: JSON.stringify(payload), headers: { "Content-Type": "application/json" },
});

test("durable receipt covers each child, replay is idempotent, and backend returns explicit robot marks", async () => {
  const db = database();
  for (let i = 0; i < 2; i++) {
    const response = await handleMissionProgress(request(view()), "parent", db.get);
    assert.equal(response.status, 200);
    assert.deepEqual((await response.json()).confirmed, [
      { generation: "2", profileId: "101", throughRevision: "9007199254740993" },
      { generation: "2", profileId: "202", throughRevision: "9007199254740993" },
    ]);
  }
  const response = await handleMissionProgress(request(), "parent", db.get);
  assert.equal(response.headers.get("Cache-Control"), "private, no-store");
  assert.deepEqual((await response.json()).view, view());
  assert.deepEqual(db.record.missionProgress?.profiles[0].missions[0].objectives, { completion: false, anotherApproach: true, bonus: false });
});

test("backend rejects unauthenticated, unpaired, unmapped, pending and fixture uploads", async () => {
  const unauth = await handleMissionProgress(request(view()), null, async () => assert.fail("unauthorized DB access"));
  assert.equal(unauth.status, 401);
  for (const kind of ["unpaired", "unmapped", "pending", "fixture"]) {
    const db = database(); const payload = view();
    if (kind === "unpaired") db.record.pairedRobotId = "other";
    if (kind === "unmapped") payload.profiles[0].profileId = "unknown";
    if (kind === "pending") db.record.children[0].robotRegistration = "pending";
    if (kind === "fixture") payload.robotId = "4242001";
    const res = await handleMissionProgress(request(payload), "parent", db.get);
    assert.ok(res.status === 400 || res.status === 403 || res.status === 409);
    assert.equal(db.writes, 0);
  }
});

test("failure or concurrent pairing/profile/progress update returns no durable confirmation", async () => {
  for (const kind of ["failure", "conflict"]) {
    const db = database(); if (kind === "failure") db.fail(); else db.conflict();
    const res = await handleMissionProgress(request(view()), "parent", db.get);
    assert.equal(res.status, kind === "failure" ? 503 : 409);
    assert.equal((await res.json()).confirmed, undefined);
    assert.equal(db.record.missionProgress, undefined);
  }
});

test("per-child revisions are monotonic; newer generation snapshots replace missions and removed roster; stale uploads cannot resurrect them", async () => {
  const db = database();
  assert.equal((await handleMissionProgress(request(view()), "parent", db.get)).status, 200);
  assert.equal((await handleMissionProgress(request(view("1")), "parent", db.get)).status, 409);
  const reset = view("0", "3"); reset.profiles = [];
  assert.equal((await handleMissionProgress(request(reset), "parent", db.get)).status, 200);
  assert.deepEqual(db.record.missionProgress, reset);
  assert.equal((await handleMissionProgress(request(view()), "parent", db.get)).status, 409);
  const newRoster = view("2", "3"); newRoster.profiles = [];
  assert.equal((await handleMissionProgress(request(newRoster), "parent", db.get)).status, 200);
  assert.equal((await handleMissionProgress(request(view("1", "3")), "parent", db.get)).status, 409);
  assert.equal((await handleMissionProgress(request(view("2", "3")), "parent", db.get)).status, 409);
});

test("equivalent reordered retry is accepted and unknown fields are excluded from durable progress", async () => {
  const db = database();
  const first = view(); first.profiles[0].unlockedAdventures = [1, 2];
  assert.equal((await handleMissionProgress(request(first), "parent", db.get)).status, 200);
  const reordered = view(); reordered.profiles.reverse(); reordered.profiles[1].unlockedAdventures = [2, 1];
  const res = await handleMissionProgress(request({ ...reordered, clientAssignedAwards: 1000 }), "parent", db.get);
  assert.equal(res.status, 200);
  assert.equal("clientAssignedAwards" in db.record.missionProgress!, false);
  assert.equal(db.record.missionProgress?.profiles[0].missions[0].bestStars, 3);
});
