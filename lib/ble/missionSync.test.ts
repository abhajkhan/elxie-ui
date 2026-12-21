import assert from "node:assert/strict";
import test from "node:test";
import valid from "@elxie/product-contract/valid.json";
import invalid from "@elxie/product-contract/invalid.json";
import { ProductChannel } from "./productChannel";
import { validFrame } from "./product";
import { ProductResponseError } from "./errors";
import { pullFixtureMissions, isFixtureMissionView, pullMissions, flushMissionCloud, isMissionView, missionSyncError, type MissionCache, type MissionStorage } from "./missionSync";

const record = (missionId = "1.1", revision = "9007199254740993") => ({ missionId, revision, bestStars: 3,
  objectives: { completion: false, anotherApproach: true, bonus: false } });
const entry = (profileId = "101", mode = "snapshot", recordCount = 1) => ({ profileId, mode, recordCount, unlockedAdventures: [1, 2] });
function memory(initial?: MissionCache) {
  let data = initial && structuredClone(initial);
  let fail = false;
  const storage: MissionStorage = {
    async load() { return data && structuredClone(data); },
    async commit(next, previous) {
      assert.deepEqual(data, previous);
      if (fail) throw new ProductResponseError("STORAGE_FAILURE", true);
      data = structuredClone(next);
    },
  };
  return { storage, get data() { return data; }, fail() { fail = true; } };
}
function robot(profiles = [entry("101", "snapshot", 2), entry("202")]) {
  const requests: { name: string; data: Record<string, unknown> }[] = [];
  const manifest = { syncId: "cut", generation: "2", throughRevision: "9007199254740993", profiles };
  let onRequest: ((name: string, data: Record<string, unknown>, result: Record<string, unknown>) => void) | undefined;
  const channel = new ProductChannel(async line => {
    const frame = JSON.parse(line);
    requests.push(frame);
    let result: Record<string, unknown>;
    switch (frame.name) {
      case "sync.begin": result = manifest; break;
      case "sync.page": result = { ...frame.data, record: record(`${frame.data.profileId}.${frame.data.index}`) }; break;
      case "sync.finish": result = { statusStreaming: true }; break;
      case "sync.ackCloud": result = frame.data; break;
      default: throw new Error("Unexpected operation");
    }
    onRequest?.(frame.name, frame.data, result);
    channel.receiveLine(JSON.stringify({ v: 1, type: "res", id: frame.id, ok: true, data: result }));
  });
  channel.open();
  return { channel, requests, manifest, intercept(fn: typeof onRequest) { onRequest = fn; } };
}
const receipts = (cache: MissionCache) => cache.view.profiles.map(p => ({ generation: cache.view.generation, profileId: p.profileId, throughRevision: p.revision }));

test("companion fixture shares sync ordering but keeps synthetic views local and rejects production uploads", async () => {
  const db = memory();
  const r = robot();
  r.intercept(name => { if (name === "sync.finish") assert.equal(db.data?.view.profiles.length, 2); });
  const result = await pullFixtureMissions(r.channel, db.storage);
  assert.equal(result.view.robotId, "4242001");
  assert.equal(isFixtureMissionView(result.view), true);
  assert.equal(isMissionView(result.view), false);
  assert.deepEqual(result.pendingCloud, []);
  assert.equal(result.cloudPending, false);
  assert.equal(r.requests.at(-1)?.name, "sync.finish");
  await assert.rejects(pullMissions(r.channel, "4242001", db.storage), /INVALID_PROFILE/);
  const poisoned = memory({ ...result, cloudPending: true, pendingCloud: ["101"] });
  await assert.rejects(flushMissionCloud(r.channel, poisoned.storage, async () => {
    assert.fail("Fixture data reached upload callback");
  }), /INVALID_PROFILE/);
  assert.equal(r.requests.some(r => r.name === "sync.ackCloud"), false);
});

test("fixture cache cannot be used as production progress or lose its complete view on interrupted paging", async () => {
  const db = memory();
  const first = await pullFixtureMissions(robot().channel, db.storage);
  await assert.rejects(pullMissions(robot().channel, "robot", db.storage), /STORAGE_FAILURE/);
  const r = robot();
  r.intercept((name, data) => { if (name === "sync.page" && data.profileId === "202") throw new Error("interrupted"); });
  await assert.rejects(pullFixtureMissions(r.channel, db.storage), /write sync.page/);
  assert.deepEqual(db.data, first);
  assert.equal(r.requests.some(r => r.name === "sync.finish"), false);
});

test("first sync pages each manifest child in order, commits the full roster before finish and preserves explicit marks", async () => {
  const db = memory(); const r = robot();
  r.intercept(name => { if (name === "sync.finish") assert.equal(db.data?.view.profiles.length, 2); });
  const result = await pullMissions(r.channel, "robot", db.storage);
  assert.deepEqual(r.requests[0].data, { generation: null, cursors: [] });
  assert.deepEqual(r.requests.filter(r => r.name === "sync.page").map(r => [r.data.profileId, r.data.index]), [["101", 0], ["101", 1], ["202", 0]]);
  assert.equal(result.view.profiles[0].revision, "9007199254740993");
  assert.deepEqual(result.view.profiles[0].missions[0].objectives, record().objectives);
  assert.equal(result.view.profiles[0].missions[0].bestStars, 3);
  assert.deepEqual(result.pendingCloud, ["101", "202"]);
  assert.equal(r.requests.some(r => r.name === "sync.ackCloud"), false);
});

test("delta uses cached per-child cursors; zero-record delta updates unlocks and reconciles roster", async () => {
  const db = memory(); await pullMissions(robot().channel, "robot", db.storage);
  const r = robot([entry("101", "delta", 0)]);
  r.manifest.throughRevision = "9007199254740994";
  r.manifest.profiles[0].unlockedAdventures = [1, 3];
  const next = await pullMissions(r.channel, "robot", db.storage);
  assert.deepEqual(r.requests[0].data, { generation: "2", cursors: [
    { profileId: "101", revision: "9007199254740993" }, { profileId: "202", revision: "9007199254740993" },
  ] });
  assert.equal(next.view.profiles.length, 1);
  assert.equal(next.view.profiles[0].missions.length, 2);
  assert.deepEqual(next.view.profiles[0].unlockedAdventures, [1, 3]);
});

test("snapshot replaces absent records after generation and same-generation cursor resets", async () => {
  const db = memory(); await pullMissions(robot().channel, "robot", db.storage);
  for (const generation of ["2", "3"]) {
    const r = robot([entry("101", "snapshot", 0)]); r.manifest.generation = generation;
    const next = await pullMissions(r.channel, "robot", db.storage);
    assert.deepEqual(next.view.profiles[0].missions, []);
    assert.deepEqual(next.pendingCloud, ["101"]);
  }
});

test("malformed, duplicate, wrong-child, skipped, out-of-cut pages never commit or finish", async () => {
  for (const damage of [
    (p: Record<string, unknown>) => { p.profileId = "other-child"; },
    (p: Record<string, unknown>) => { p.index = 2; },
    (p: Record<string, unknown>) => { p.syncId = "other-cut"; },
    (p: Record<string, unknown>) => { p.record = record("repeat"); },
    (p: Record<string, unknown>) => { p.record = record("future", "9007199254740994"); },
    (p: Record<string, unknown>) => { p.record = { ...record(), bestStars: 4 }; },
  ]) {
    const db = memory(); const r = robot();
    r.intercept((name, _data, result) => { if (name === "sync.page") damage(result); });
    await assert.rejects(pullMissions(r.channel, "robot", db.storage));
    assert.equal(db.data, undefined);
    assert.equal(r.requests.some(r => r.name === "sync.finish"), false);
  }
});

test("disconnect, generation invalidation, and failed durable commit keep committed cursors untouched", async () => {
  for (const kind of ["disconnect", "generation", "storage"]) {
    const db = memory(); await pullMissions(robot().channel, "robot", db.storage);
    const previous = structuredClone(db.data); const r = robot(); let current = true;
    if (kind === "storage") db.fail();
    r.intercept(name => {
      if (name === "sync.page" && kind === "disconnect") r.channel.close();
      if (name === "sync.page" && kind === "generation") current = false;
    });
    await assert.rejects(pullMissions(r.channel, "robot", db.storage, () => current));
    assert.deepEqual(db.data, previous);
    assert.equal(r.requests.some(r => r.name === "sync.finish"), false);
  }
});

test("cloud failure and missing confirmation never ack; lost ack retries after durable backend confirmation without erasing progress", async () => {
  const db = memory(); const r = robot(); await pullMissions(r.channel, "robot", db.storage);
  const saved = structuredClone(db.data!);
  await assert.rejects(flushMissionCloud(r.channel, db.storage, async () => { throw new Error("offline"); }));
  await assert.rejects(flushMissionCloud(r.channel, db.storage, async () => []));
  assert.equal(r.requests.some(r => r.name === "sync.ackCloud"), false);
  r.intercept(name => { if (name === "sync.ackCloud") r.channel.close(); });
  await assert.rejects(flushMissionCloud(r.channel, db.storage, async () => receipts(saved)));
  assert.deepEqual(db.data, saved);
  const reconnect = robot(); let confirmed = false;
  reconnect.intercept(name => { if (name === "sync.ackCloud") assert.equal(confirmed, true); });
  await flushMissionCloud(reconnect.channel, db.storage, async () => { confirmed = true; return receipts(saved); });
  assert.deepEqual(db.data?.view, saved.view);
  assert.deepEqual(db.data?.pendingCloud, []);
  assert.equal(db.data?.cloudPending, false);
});

test("empty roster still finishes and durably uploads roster removal", async () => {
  const db = memory(); const r = robot([]); await pullMissions(r.channel, "robot", db.storage);
  let uploaded = false;
  await flushMissionCloud(r.channel, db.storage, async view => { uploaded = true; assert.deepEqual(view.profiles, []); return []; });
  assert.equal(uploaded, true);
  assert.equal(db.data?.cloudPending, false);
  assert.deepEqual(r.requests.map(r => r.name), ["sync.begin", "sync.finish"]);
});

test("removed cached profile restarts begin without cursors and replaces the roster", async () => {
  const db = memory(); await pullMissions(robot().channel, "robot", db.storage);
  const requests: unknown[] = []; const empty = robot([]);
  const source = { async request<T>(name: string, data?: object): Promise<T> {
    requests.push(data);
    if (requests.length === 1) throw new ProductResponseError("INVALID_PROFILE", false);
    return empty.channel.request<T>(name, data);
  } };
  await pullMissions(source, "robot", db.storage);
  assert.deepEqual(requests[1], { generation: null, cursors: [] });
  assert.deepEqual(db.data?.view.profiles, []);
});

test("canonical sync fixtures pass schema validation and invalid fixtures fail", () => {
  let count = 0;
  for (const fixture of valid) {
    const frame = fixture.frame;
    if (!frame) continue;
    const name = "to" in fixture ? fixture.to : "name" in frame ? frame.name : undefined;
    if (typeof name !== "string" || !name.startsWith("sync.")) continue;
    count++;
    assert.equal(validFrame(frame, frame.type === "res" ? "robot" : "app", name), true, fixture.note);
  }
  assert.ok(count >= 8);
  for (const fixture of invalid) {
    const frame = fixture.frame;
    if (!frame) continue;
    const name = "to" in fixture ? fixture.to : "name" in frame ? frame.name : undefined;
    if (typeof name === "string" && name.startsWith("sync.")) assert.equal(validFrame(frame, frame.type === "res" ? "robot" : "app", name), false, fixture.note);
  }
});

test("cache/backend validation rejects fixture identities, duplicates, uint64 overflow, and inferred marks", async () => {
  const db = memory(); await pullMissions(robot().channel, "robot", db.storage);
  const view = db.data!.view;
  assert.equal(isMissionView(view), true);
  for (const robotId of ["4242001", "fictional-profile-robot"]) assert.equal(isMissionView({ ...view, robotId }), false);
  assert.equal(isMissionView({ ...view, generation: "18446744073709551616" }), false);
  assert.equal(isMissionView({ ...view, profiles: [view.profiles[0], view.profiles[0]] }), false);
  const broken = structuredClone(view);
  Reflect.deleteProperty(broken.profiles[0].missions[0], "objectives");
  assert.equal(isMissionView(broken), false);
  for (const code of ["INVALID_PROFILE", "TRANSFER_EXPIRED", "STORAGE_FAILURE", "INVALID_STATE"]) {
    assert.match(missionSyncError(new ProductResponseError(code, true)), /retry/i);
  }
});

test("expired transfers, storage errors, and invalid state preserve old progress; retry starts a new begin", async () => {
  for (const code of ["TRANSFER_EXPIRED", "STORAGE_FAILURE", "INVALID_STATE", "INVALID_PROFILE"]) {
    const db = memory(); await pullMissions(robot().channel, "robot", db.storage);
    const previous = structuredClone(db.data);
    const fresh = robot();
    const source = { async request<T>(name: string, data?: object): Promise<T> {
      if (name === "sync.page") throw new ProductResponseError(code, true);
      return fresh.channel.request<T>(name, data);
    } };
    await assert.rejects(pullMissions(source, "robot", db.storage), new RegExp(code));
    assert.deepEqual(db.data, previous);
    assert.equal(fresh.requests.some(r => r.name === "sync.finish"), false);
    const reconnect = robot();
    await pullMissions(reconnect.channel, "robot", db.storage);
    assert.equal(reconnect.requests[0].name, "sync.begin");
  }
});

test("delta cannot cross generation, roll its cursor backward, or replay records at the cursor", async () => {
  for (const kind of ["generation", "cursor", "replayed-record"]) {
    const db = memory(); await pullMissions(robot().channel, "robot", db.storage);
    const before = structuredClone(db.data);
    const r = robot([entry("101", "delta", kind === "replayed-record" ? 1 : 0)]);
    if (kind === "generation") r.manifest.generation = "3";
    if (kind === "cursor") r.manifest.throughRevision = "1";
    await assert.rejects(pullMissions(r.channel, "robot", db.storage));
    assert.deepEqual(db.data, before);
  }
});

test("account filter: every manifest page is served, but only own children are stored, uploaded and acknowledged", async () => {
  const db = memory(); const r = robot();
  const own = (id: string) => id === "101";
  r.intercept(name => {
    if (name === "sync.finish") assert.deepEqual(db.data?.view.profiles.map(p => p.profileId), ["101"]);
  });
  const result = await pullMissions(r.channel, "robot", db.storage, () => true, own);
  // The wire transfer completed: both children's pages, then finish.
  assert.deepEqual(r.requests.filter(q => q.name === "sync.page").map(q => q.data.profileId), ["101", "101", "202"]);
  assert.equal(r.requests.at(-1)?.name, "sync.finish");
  assert.deepEqual(result.pendingCloud, ["101"]);
  assert.equal(JSON.stringify(db.data).includes("202"), false);
  const uploaded: string[][] = [];
  await flushMissionCloud(r.channel, db.storage, async view => {
    uploaded.push(view.profiles.map(p => p.profileId));
    return receipts({ ...result, view });
  }, () => true, own);
  assert.deepEqual(uploaded, [["101"]]);
  assert.deepEqual(r.requests.filter(q => q.name === "sync.ackCloud").map(q => q.data.profileId), ["101"]);
  // The next begin sends a cursor only for the kept child; the other is a snapshot again.
  const next = robot([entry("101", "delta", 0), entry("202")]);
  await pullMissions(next.channel, "robot", db.storage, () => true, own);
  assert.deepEqual((next.requests[0].data.cursors as { profileId: string }[]).map(c => c.profileId), ["101"]);
});

test("a change to an unmatched selection mid-transfer stops before anything is stored or uploaded", async () => {
  const db = memory(); const r = robot();
  let matched = true;
  r.intercept((name, data) => { if (name === "sync.page" && data.profileId === "202") matched = false; });
  await assert.rejects(pullMissions(r.channel, "robot", db.storage, () => matched, id => id === "101"), /interrupted/);
  assert.equal(db.data, undefined);
  assert.equal(r.requests.some(q => q.name === "sync.finish"), false);
});
