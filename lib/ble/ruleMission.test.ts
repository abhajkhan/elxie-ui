import assert from "node:assert/strict";
import test, { type TestContext } from "node:test";
import valid from "@elxie/product-contract/valid.json";
import type { MissionState } from "../domain/ruleMission";
import { ProductResponseError } from "./errors";
import { ProtocolClient } from "./protocolClient";
import { BleTransport, type MessageCallback } from "./transport";

type Request = { id: string; name: string; data: Record<string, unknown> };
const status = { activity: "blocks", owner: "remote", remoteConnected: true, robotBatteryPct: 83, remoteBatteryPct: 61 };
const settle = () => new Promise(resolve => setImmediate(resolve));

/** ELXIE on the other end of the link, with one mission. */
class Robot extends BleTransport {
  requests: Request[] = [];
  capabilities = ["mission.rule"];
  mission: MissionState | null = null;
  refuse = false;
  holdState = false;
  private connected = false;
  private listener?: MessageCallback;
  private drop?: (connected: boolean) => void;
  override async connect() { this.connected = true; }
  override disconnect() { this.connected = false; }
  override isConnected() { return this.connected; }
  override getDeviceName() { return "ELXIE"; }
  override subscribeToMessages(listener: MessageCallback) { this.listener = listener; return () => {}; }
  override subscribeToConnectionChange(listener: (connected: boolean) => void) { this.drop = listener; return () => {}; }
  lose() { this.connected = false; this.drop?.(false); }
  override async write(line: string) {
    const request: Request = JSON.parse(line);
    this.requests.push(request);
    if (request.name === "mission.getState" && this.holdState) return;
    this.answer(request);
  }
  answer(request: Request) {
    if (this.refuse && request.name.startsWith("mission.")) {
      this.emit({ type: "res", id: request.id, ok: false, error: { code: "INVALID_STATE", retryable: false } });
      return;
    }
    const data: Record<string, object> = {
      "device.hello": { protocol: { major: 1, minor: 2 }, firmware: "4", capabilities: this.capabilities },
      "device.getState": status,
      "mission.getState": { mission: this.mission },
    };
    this.emit({ type: "res", id: request.id, ok: true, data: data[request.name] ?? {} });
  }
  tell(change: Partial<MissionState>) {
    this.mission = { ...this.mission!, ...change };
    this.emit({ type: "event", name: "mission.stateChanged", data: this.mission });
  }
  emit(frame: object) { this.listener?.(JSON.stringify({ v: 1, ...frame })); }
  sent(name: string) { return this.requests.filter(request => request.name === name); }
}

const invite: MissionState = {
  attemptId: "41", missionId: "3.3", seq: 1, player: "none", phase: "inviting", rule: null, scene: null, anotherIdea: false,
  count: 0, goal: 1, stars: 0, guardMs: null, wait: null, note: "none",
};

async function start(t: TestContext, prepare: (robot: Robot) => void = () => {}) {
  const robot = new Robot();
  prepare(robot);
  const client = new ProtocolClient(robot);
  const seen: (MissionState | null)[] = [];
  client.onMission = mission => seen.push(mission);
  t.after(() => client.disconnect());
  await client.connect();
  await settle();
  return { robot, client, seen };
}

test("a mission opened on ELXIE is seen, joined and played", async t => {
  const { robot, client, seen } = await start(t);
  assert.equal(robot.sent("mission.getState").length, 1);
  assert.deepEqual(seen, []);
  robot.mission = invite;
  robot.tell({});
  assert.deepEqual(seen, [invite]);
  await client.joinMission("41");
  await client.sendMissionRule("41", "stop");
  await client.sendMissionInput("41", "changeRule");
  assert.deepEqual(robot.requests.slice(-3).map(({ name, data }) => ({ name, data })), [
    { name: "mission.join", data: { attemptId: "41" } },
    { name: "mission.setRule", data: { attemptId: "41", if: "objectInFront", then: "stop" } },
    { name: "mission.input", data: { attemptId: "41", input: "changeRule" } },
  ]);
  robot.refuse = true;
  await assert.rejects(client.joinMission("40"), error => error instanceof ProductResponseError && error.code === "INVALID_STATE");
});

test("a mission that was already open is read on connect", async t => {
  const { seen } = await start(t, robot => { robot.mission = { ...invite, seq: 9, player: "remote", phase: "running" }; });
  assert.equal(seen.length, 1);
  assert.equal(seen[0]?.phase, "running");
});

test("ELXIE without the capability is not asked", async t => {
  const { robot, seen } = await start(t, r => { r.capabilities = []; });
  assert.equal(robot.sent("mission.getState").length, 0);
  assert.deepEqual(seen, []);
});

test("older states are dropped, also when seq wraps, and a new attempt starts over", async t => {
  const { robot, seen } = await start(t);
  robot.mission = invite;
  robot.tell({ seq: 65535 });
  robot.tell({ seq: 0, phase: "picking" });
  robot.tell({ seq: 65534, phase: "inviting" });
  assert.deepEqual(seen.map(state => state?.seq), [65535, 0]);
  robot.tell({ attemptId: "42", seq: 1 });
  assert.equal(seen.at(-1)?.attemptId, "42");
});

test("an event that overtakes the state reply wins", async t => {
  const { robot, seen } = await start(t, r => { r.holdState = true; });
  const reply = robot.sent("mission.getState")[0];
  robot.mission = invite;
  robot.tell({ seq: 2, phase: "picking", player: "app" });
  robot.mission = null;
  robot.answer(reply);
  await settle();
  assert.equal(seen.length, 1);
  assert.equal(seen[0]?.phase, "picking");
});

test("a lost last event is repaired when the activity changes; a finished mission keeps its stars", async t => {
  const { robot, seen } = await start(t);
  robot.mission = invite;
  robot.tell({ phase: "picking" });
  robot.mission = null; // "ended" never arrived
  robot.emit({ type: "event", name: "device.stateChanged", data: { activity: "idle" } });
  await settle();
  assert.equal(seen.at(-1), null);
  robot.mission = invite;
  robot.tell({ attemptId: "42", phase: "done", stars: 3 });
  robot.mission = null;
  robot.emit({ type: "event", name: "device.stateChanged", data: { activity: "idle" } });
  await settle();
  assert.equal(seen.at(-1)?.stars, 3);
});

test("a lost connection forgets the mission", async t => {
  const { robot, seen } = await start(t);
  robot.mission = invite;
  robot.tell({});
  robot.lose();
  assert.equal(seen.at(-1), null);
});

test("every state in the shared fixtures is understood", async t => {
  const { robot, seen } = await start(t);
  const events = valid.filter(item => (item.frame as { name?: string }).name === "mission.stateChanged");
  assert.ok(events.length >= 5);
  for (const [index, item] of events.entries()) {
    const frame = item.frame as unknown as { data: MissionState };
    robot.emit({ type: "event", name: "mission.stateChanged", data: { ...frame.data, attemptId: String(index + 1) } });
  }
  assert.equal(seen.length, events.length);
});
