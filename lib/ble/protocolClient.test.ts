import assert from "node:assert/strict";
import test from "node:test";
import { ProtocolClient } from "./protocolClient";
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
