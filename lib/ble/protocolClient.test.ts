import assert from "node:assert/strict";
import test from "node:test";
import valid from "@elxie/product-contract/valid.json";
import { watchCompanionState, type CompanionState } from "./deviceState";
import { ProtocolClient } from "./protocolClient";
import { ProductChannel } from "./productChannel";
import { BleError, ProductResponseError, bleErrorCode, bleErrorMessage } from "./errors";
import { BleTransport, type MessageCallback } from "./transport";

type Request = { id: string; type: string; name?: string; data?: unknown };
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
  override getDeviceName() { return "ELXIE"; }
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
      throw new Error("Unexpected request: " + request.name);
  }
}

test("normal robot connect negotiates the product protocol and reads status without acquiring control", async t => {
  const transport = new RobotTransport(productResponse);
  const client = new ProtocolClient(transport);
  t.after(() => client.disconnect());

  assert.deepEqual(await client.connect(), { name: "ELXIE", firmware: "current" });
  assert.equal(client.isHandshakeComplete(), true);
  assert.equal(client.ride.snapshot.activity, snapshot.activity);
  assert.equal(client.ride.snapshot.owner, snapshot.owner);
  assert.equal(client.ride.snapshot.robotBatteryPct, 83);
  assert.equal(client.ride.snapshot.remoteBatteryPct, 61);
  transport.emit({ v: 1, type: "stream", name: "telemetry.status", data: {
    seq: 1, uptimeMs: 1000, remoteConnected: true, robotBatteryPct: 82, remoteBatteryPct: 60, remoteBatteryAgeMs: 100,
  } });
  assert.equal(client.ride.snapshot.robotBatteryPct, 82);
  assert.equal(client.ride.snapshot.remoteBatteryPct, 60);
  assert.deepEqual(transport.requests.map(request => request.name ?? request.type), [
    "device.hello", "device.getState", "telemetry.subscribe",
  ]);
  assert.deepEqual(transport.chunkSizes, [undefined, undefined, undefined]);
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
  await assert.rejects(client.connect(), (error: unknown) => error instanceof BleError && error.code === "P3_AUTH_REQUIRED");
  assert.equal(client.isConnected(), false);
  assert.deepEqual(transport.requests.map(request => request.name), ["device.hello"]);
});

test("an unanswered product hello times out without sending a legacy request", async t => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const transport = new RobotTransport(() => undefined);
  const client = new ProtocolClient(transport);
  t.after(() => client.disconnect());
  const connection = client.connect();
  const rejected = assert.rejects(connection,
    (error: unknown) => error instanceof BleError && error.code === "HELLO_TIMEOUT");
  await new Promise<void>(resolve => setImmediate(resolve));
  t.mock.timers.tick(2000);
  await rejected;
  assert.equal(client.isConnected(), false);
  assert.equal(client.isHandshakeComplete(), false);
  assert.deepEqual(transport.requests.map(request => request.name), ["device.hello"]);
});

test("legacy envelopes are rejected and cannot resolve product requests", async () => {
  const product = new ProductChannel(async () => {});
  product.open();
  const pending = product.request("device.getState");
  assert.deepEqual(product.receiveLine(JSON.stringify({ v: 1, type: "device_info", id: "p1", payload: {} })),
    { kind: "invalid", code: "INVALID_SCHEMA" });
  product.close();
  await assert.rejects(pending, (error: unknown) => bleErrorCode(error) === "DISCONNECTED");
});

test("BLE errors retain codes and show actionable messages without wire payloads", () => {
  assert.equal(bleErrorCode(new DOMException("private chooser detail", "NotFoundError")), "NO_DEVICE_SELECTED");
  assert.match(bleErrorMessage(new BleError("HELLO_TIMEOUT", "private detail")), /handshake/);
  assert.match(bleErrorMessage(new ProductResponseError("UNAUTHORIZED", false)), /authorization/);
  assert.match(bleErrorMessage(new BleError("WRITE_FAILED", "private detail")), /send the command/);
  assert.match(bleErrorMessage(new ProductResponseError("BUSY", true), "control"), /busy/);
  assert.doesNotMatch(bleErrorMessage(new Error("private payload")), /private payload/);
});

function receive(product: ProductChannel, frame: object) {
  return product.receiveLine(JSON.stringify(frame));
}

test("the product channel matches concurrent replies by ID and clears writes on disconnect", async () => {
  const sent: { frame: Request; current: () => boolean }[] = [];
  const product = new ProductChannel(async (line, current) => { sent.push({ frame: JSON.parse(line), current }); });
  product.open();
  const state = product.request("device.getState");
  const stop = product.request("control.stop");
  receive(product, { v: 1, type: "res", id: sent[1].frame.id, ok: true, data: {} });
  receive(product, { v: 1, type: "res", id: sent[0].frame.id, ok: true, data: snapshot });
  assert.deepEqual(await stop, {});
  assert.deepEqual(await state, snapshot);
  const pending = product.request("device.getState");
  product.close();
  assert.equal(sent.every(item => !item.current()), true);
  await assert.rejects(pending, /disconnected/);
});

test("only valid, bounded product messages reach product listeners or pending requests", async t => {
  const sent: Request[] = [];
  const product = new ProductChannel(async line => { sent.push(JSON.parse(line)); });
  product.open();
  t.after(() => product.close());
  const change = { v: 1, type: "event", name: "device.stateChanged", data: { activity: "idle", owner: "remote" } };
  const observed: unknown[] = [];
  product.subscribe("device.stateChanged", data => observed.push(data));

  assert.deepEqual(product.receiveLine("{"), { kind: "invalid", code: "INVALID_JSON" });
  assert.deepEqual(product.receiveLine("[]"), { kind: "invalid", code: "INVALID_SCHEMA" });
  assert.deepEqual(receive(product, { ...change, data: { ...change.data, extra: "🤖".repeat(128) } }),
    { kind: "invalid", code: "FRAME_TOO_LARGE" });
  assert.deepEqual(receive(product, { ...change, v: 2 }), { kind: "product" });
  assert.deepEqual(receive(product, { ...change, data: { ...change.data, activity: 12 } }), { kind: "product" });
  assert.deepEqual(receive(product, { ...change, type: "query" }), { kind: "invalid", code: "INVALID_SCHEMA" });
  assert.deepEqual(receive(product, change), { kind: "product" });
  assert.deepEqual(observed, [change.data]);

  const pending = product.request("device.getState");
  receive(product, { v: 1, type: "res", id: sent[0].id, ok: true, data: {} });
  await assert.rejects(pending, /Invalid ELXIE response for device.getState/);
});

test("write failures expose a structured code and expire the queued request", async () => {
  for (const synchronous of [false, true]) {
    let current: (() => boolean) | undefined;
    const product = new ProductChannel((_line, eligible) => {
      current = eligible;
      const error = new Error("private GATT details");
      if (synchronous) throw error;
      return Promise.reject(error);
    });
    product.open();
    await assert.rejects(product.request("device.getState"),
      (error: unknown) => error instanceof BleError && error.code === "WRITE_FAILED");
    assert.equal(current?.(), false);
    product.close();
  }
});

test("one failed product listener does not prevent other listeners receiving state", () => {
  const product = new ProductChannel(async () => {});
  product.open();
  product.subscribe("device.stateChanged", () => { throw new Error("bad listener"); });
  const received: unknown[] = [];
  product.subscribe("device.stateChanged", state => received.push(state));
  receive(product, { v: 1, type: "event", name: "device.stateChanged", data: { activity: "idle", owner: "remote" } });
  assert.deepEqual(received, [{ activity: "idle", owner: "remote" }]);
  product.close();
});

test("a queued product stream write expires across reconnect", async () => {
  const writes: (() => boolean)[] = [];
  const product = new ProductChannel(async (_line, current) => { writes.push(current); });
  product.open();
  await product.sendStream("control.drive", { sessionId: "old", seq: 1, x: 350, y: 0 }, () => true);
  assert.equal(writes[0](), true);
  product.close();
  product.open();
  assert.equal(writes[0](), false);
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
    receive(product, { ...fixture, id: sent.at(-1)!.id, data: {
      ...snapshot, companion: { robotId: "robot-demo", name: "ELXIE", generation, selectionRevision, activeProfileId },
    } });
  }
  function select(generation: string, selectionRevision: string, activeProfileId: string | null) {
    receive(product, {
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

  receive(product, { v: 1, type: "event", name: "profile.changed",
    data: { generation: "2", selectionRevision: "1", activeProfileId: "child-a" } });
  receive(product, { v: 1, type: "res", id: sent[0].id, ok: false,
    error: { code: "UNAUTHORIZED", retryable: false } });
  await new Promise<void>(resolve => setImmediate(resolve));
  receive(product, { v: 1, type: "event", name: "profile.changed",
    data: { generation: "2", selectionRevision: "2", activeProfileId: "child-b" } });
  assert.equal(sent.length, 1);
  assert.equal(errors.length, 1);
  assert.ok(errors[0] instanceof ProductResponseError);
  assert.equal(errors[0].code, "UNAUTHORIZED");
});
