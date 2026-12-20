import assert from "node:assert/strict";
import test from "node:test";
import valid from "@elxie/product-contract/valid.json";
import { CompanionAuthorizationUnavailable, watchCompanionState, type CompanionState } from "./deviceState";
import { ProtocolClient } from "./protocolClient";
import { ProductChannel, ProductResponseError } from "./productChannel";
import { BleTransport, type MessageCallback } from "./transport";

type Request = { id: string; type: string; name?: string; data?: unknown };
const identity = { deviceId: "robot-1", name: "ELXIE", model: "ESP32-S3", firmware: "old", protocolVersion: 1 };
const snapshot = { activity: "idle", owner: "remote", remoteConnected: true, robotBatteryPct: 83, remoteBatteryPct: 61 };

class RobotTransport extends BleTransport {
  readonly requests: Request[] = [];
  readonly chunkSizes: (number | undefined)[] = [];
  private connected = false;
  private listener?: MessageCallback;

  constructor(private readonly receive: (request: Request) => object | undefined) { super(); }
  override async connect() { this.connected = true; }
  override disconnect() { this.connected = false; }
  override isConnected() { return this.connected; }
  override subscribeToMessages(listener: MessageCallback) {
    this.listener = listener;
    return () => { this.listener = undefined; };
  }
  override async write(line: string, chunkSize?: number) {
    const request: Request = JSON.parse(line);
    this.requests.push(request);
    this.chunkSizes.push(chunkSize);
    const response = this.receive(request);
    if (response) this.emit({ v: 1, id: request.id, ...response });
  }
  emit(message: object) { this.listener?.(JSON.stringify(message)); }
}

function productResponse(request: Request) {
  switch (request.name) {
    case "device.hello":
      return { type: "res", ok: true, data: {
        protocol: { major: 1, minor: 2 }, firmware: "current", capabilities: ["activity.freeRide", "control.app", "telemetry.status"],
      } };
    case "device.getState": return { type: "res", ok: true, data: snapshot };
    case "telemetry.subscribe":
      assert.deepEqual(request.data, { groups: ["status"] });
      return { type: "res", ok: true, data: { granted: ["status"], pending: [] } };
    default:
      if (request.type === "device_info_request") return { type: "device_info", payload: identity };
      throw new Error("Unexpected request: " + request.name);
  }
}

test("normal robot connect negotiates the product protocol and reads status without acquiring control", async t => {
  const transport = new RobotTransport(productResponse);
  const client = new ProtocolClient(transport);
  t.after(() => client.disconnect());

  assert.deepEqual(await client.connect(), { ...identity, firmware: "current" });
  assert.equal(client.isHandshakeComplete(), true);
  assert.equal(client.usesProductProtocol, true);
  assert.equal(client.ride.snapshot.activity, snapshot.activity);
  assert.equal(client.ride.snapshot.owner, snapshot.owner);
  assert.equal(client.ride.snapshot.robotBatteryPct, 83);
  assert.equal(client.ride.snapshot.remoteBatteryPct, 61);
  transport.emit({ v: 1, type: "stream", name: "telemetry.status", data: {
    seq: 1, uptimeMs: 1000, remoteConnected: true, robotBatteryPct: 82, remoteBatteryPct: 60, remoteBatteryAgeMs: 100,
  } });
  assert.equal(client.ride.snapshot.robotBatteryPct, 82);
  assert.equal(client.ride.snapshot.remoteBatteryPct, 60);
  await assert.rejects(client.sendJoystickInput("up"), /product firmware control flow/);
  assert.deepEqual(transport.requests.map(request => request.name ?? request.type), [
    "device.hello", "device.getState", "telemetry.subscribe", "device_info_request",
  ]);
  assert.deepEqual(transport.chunkSizes, [undefined, undefined, undefined, 20]);
});

test("product connection remains usable when the transitional identity request fails", async t => {
  const transport = new RobotTransport(request => request.type === "device_info_request"
    ? { type: "error", payload: { code: "UNKNOWN_MESSAGE_TYPE", message: "Identity unavailable" } }
    : productResponse(request));
  const client = new ProtocolClient(transport);
  t.after(() => client.disconnect());
  assert.equal(await client.connect(), null);
  assert.equal(client.isHandshakeComplete(), true);
});

test("an explicitly incompatible product robot does not fall back to legacy", async () => {
  const transport = new RobotTransport(() => ({ type: "res", ok: false, error: { code: "VERSION_MISMATCH", retryable: false } }));
  const client = new ProtocolClient(transport);
  await assert.rejects(client.connect(), /VERSION_MISMATCH/);
  assert.equal(client.isConnected(), false);
  assert.deepEqual(transport.requests.map(request => request.name), ["device.hello"]);
});

test("P3 capability discovery stops before protected device state without authorization", async () => {
  const hello = valid.find(item => item.note === "P3 capabilities")!.frame;
  const transport = new RobotTransport(request => {
    assert.equal(request.name, "device.hello");
    return { type: hello.type, ok: hello.ok, data: hello.data };
  });
  const client = new ProtocolClient(transport);
  await assert.rejects(client.connect(), CompanionAuthorizationUnavailable);
  assert.equal(client.isConnected(), false);
  assert.deepEqual(transport.requests.map(request => request.name), ["device.hello"]);
});

test("older robots still connect using the legacy hello when the product probe is unanswered", async t => {
  const transport = new RobotTransport(request => {
    if (request.name === "device.hello") return;
    if (request.type === "hello") return { type: "hello_ack", payload: { accepted: true, protocolVersion: 1 } };
    if (request.type === "device_info_request") return { type: "device_info", payload: identity };
  });
  const client = new ProtocolClient(transport);
  t.after(() => client.disconnect());
  assert.deepEqual(await client.connect(), identity);
  assert.equal(client.usesProductProtocol, false);
  assert.equal(client.isHandshakeComplete(), true);
  await client.sendJoystickInput("up");
  assert.deepEqual(transport.requests.map(request => request.name ?? request.type), [
    "device.hello", "hello", "device_info_request", "input",
  ]);
  assert.deepEqual(transport.chunkSizes, [undefined, undefined, undefined, undefined]);
});

test("the legacy path forwards profile changes and drops retired game messages", () => {
  const transport = new RobotTransport(() => undefined);
  const client = new ProtocolClient(transport);
  const received: string[] = [];
  client.onMessage(message => received.push(message.type));

  transport.emit({ v: 1, type: "card_event", payload: { kind: "profile", cardId: "card-a" } });
  transport.emit({ v: 1, type: "game_state", payload: { game: "color_quest" } });
  transport.emit({ v: 1, type: "response", response: "game_result", payload: { stars: 3 } });
  transport.emit({ v: 1, type: "results_sync", payload: { results: [] } });

  assert.deepEqual(received, ["card_event"]);
});

test("the product channel matches concurrent replies by ID and clears writes on disconnect", async () => {
  const sent: { frame: Request; current: () => boolean }[] = [];
  const product = new ProductChannel(async (line, current) => { sent.push({ frame: JSON.parse(line), current }); });
  product.open();
  const state = product.request("device.getState");
  const stop = product.request("control.stop");
  product.receive({ v: 1, type: "res", id: sent[1].frame.id, ok: true, data: {} });
  product.receive({ v: 1, type: "res", id: sent[0].frame.id, ok: true, data: snapshot });
  assert.deepEqual(await stop, {});
  assert.deepEqual(await state, snapshot);
  const pending = product.request("device.getState");
  product.close();
  assert.equal(sent.every(item => !item.current()), true);
  await assert.rejects(pending, /disconnected/);
});

test("authorized companion state follows newer card events and refreshes after a reset", async t => {
  const sent: Request[] = [];
  const product = new ProductChannel(async line => { sent.push(JSON.parse(line)); });
  const observed: (CompanionState | null)[] = [];
  const errors: unknown[] = [];
  product.open();
  const stop = watchCompanionState(product, state => observed.push(state), error => errors.push(error));
  t.after(() => { stop(); product.close(); });
  const fixture = valid.find(item => item.note === "protected device state")!.frame;
  function reply(generation: string, selectionRevision: string, activeProfileId: string) {
    product.receive({ ...fixture, id: sent.at(-1)!.id, data: {
      ...snapshot, companion: { robotId: "robot-demo", name: "ELXIE", generation, selectionRevision, activeProfileId },
    } });
  }
  function select(generation: string, selectionRevision: string, activeProfileId: string | null) {
    product.receive({
      v: 1, type: "event", name: "profile.changed", data: { generation, selectionRevision, activeProfileId },
    });
  }
  const settle = () => new Promise<void>(resolve => setImmediate(resolve));

  select("2", "9007199254740993", "child-a");
  reply("2", "9007199254740992", "child-b");
  await settle();
  assert.equal(observed.at(-1)?.companion.activeProfileId, "child-a");
  select("2", "9007199254740992", "child-b");
  assert.equal(observed.length, 1);
  select("2", "9007199254740994", null);
  assert.equal(observed.at(-1)?.companion.activeProfileId, null);

  select("3", "1", "child-b");
  assert.equal(observed.at(-1), null);
  reply("3", "1", "child-b");
  await settle();
  select("2", "9007199254740995", "child-a");
  assert.equal(observed.at(-1)?.companion.activeProfileId, "child-b");
  assert.deepEqual(sent.map(request => request.name), ["device.getState", "device.getState"]);
  assert.deepEqual(errors, []);
});

test("an authorization error does not expose or retry protected companion state", async t => {
  const sent: Request[] = [];
  const errors: unknown[] = [];
  const product = new ProductChannel(async line => { sent.push(JSON.parse(line)); });
  product.open();
  const stop = watchCompanionState(product, () => assert.fail("Protected state exposed"), error => errors.push(error));
  t.after(() => { stop(); product.close(); });

  product.receive({ v: 1, type: "event", name: "profile.changed",
    data: { generation: "2", selectionRevision: "1", activeProfileId: "child-a" } });
  product.receive({ v: 1, type: "res", id: sent[0].id, ok: false,
    error: { code: "UNAUTHORIZED", retryable: false } });
  await new Promise<void>(resolve => setImmediate(resolve));
  product.receive({ v: 1, type: "event", name: "profile.changed",
    data: { generation: "2", selectionRevision: "2", activeProfileId: "child-b" } });
  assert.equal(sent.length, 1);
  assert.equal(errors.length, 1);
  assert.ok(errors[0] instanceof ProductResponseError);
  assert.equal(errors[0].code, "UNAUTHORIZED");
});
