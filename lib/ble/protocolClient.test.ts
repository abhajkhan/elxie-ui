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

test("P3 discovery reads protected state; firmware authorization errors are preserved", async () => {
  const hello = valid.find(item => item.note === "P3 capabilities")!.frame;
  const transport = new RobotTransport(request => request.name === "device.hello"
    ? { type: hello.type, ok: hello.ok, data: hello.data }
    : { type: "res", ok: false, error: { code: "UNAUTHORIZED", retryable: false } });
  const client = new ProtocolClient(transport);
  await assert.rejects(client.connect(), error => error instanceof ProductResponseError && error.code === "UNAUTHORIZED");
  assert.equal(client.isConnected(), false);
  assert.deepEqual(transport.requests.map(request => request.name), ["device.hello", "device.getState"]);
});

test("P3 connects hello 1.2 then state, follows cards, and re-reads on reconnect without switching profiles", async () => {
  let revision = "1";
  const transport = new RobotTransport(request => {
    if (request.name === "device.hello") {
      assert.deepEqual(request.data, { client: { name: "elxie-pwa", version: "0.1.0" }, protocol: { major: 1, minor: 2 } });
      return { type: "res", ok: true, data: { protocol: { major: 1, minor: 1 }, firmware: "p3", capabilities: ["profile.active"] } };
    }
    return { type: "res", ok: true, data: { ...snapshot, companion: {
      robotId: "robot-demo", name: "Family ELXIE", generation: "2", selectionRevision: revision, activeProfileId: "child-a",
    } } };
  });
  const client = new ProtocolClient(transport);
  const observed: (CompanionState | null)[] = [];
  const switches: boolean[] = [];
  client.onCompanionState = (state, switched) => { observed.push(state); switches.push(switched); };
  try {
    assert.deepEqual(await client.connect(), { name: "Family ELXIE", firmware: "p3" });
    assert.equal(observed.at(-1)?.companion.activeProfileId, "child-a");
    assert.equal(switches.at(-1), false);
    transport.emit({ v: 1, type: "event", name: "profile.changed", data: {
      generation: "2", selectionRevision: "2", activeProfileId: "child-b",
    } });
    assert.equal(observed.at(-1)?.companion.activeProfileId, "child-b");
    assert.equal(switches.at(-1), true);
    client.disconnect();
    assert.equal(observed.at(-1), null);
    revision = "3";
    await client.connect();
    assert.equal(observed.at(-1)?.companion.selectionRevision, "3");
    assert.deepEqual(transport.requests.map(request => request.name), ["device.hello", "device.getState", "device.hello", "device.getState"]);
  } finally { client.disconnect(); }
});

test("fixture capability cannot enter the normal companion connection", async () => {
  const transport = new RobotTransport(() => ({ type: "res", ok: true, data: {
    protocol: { major: 1, minor: 1 }, firmware: "fixture", capabilities: ["profile.active", "sync.fixture.v1"],
  } }));
  const client = new ProtocolClient(transport);
  await assert.rejects(client.connect(), error => error instanceof BleError && error.code === "INVALID_RESPONSE");
  assert.deepEqual(transport.requests.map(request => request.name), ["device.hello"]);
});

test("development fixture connects and finishes local sync without calling cloud upload", async t => {
  const transport = new RobotTransport(request => {
    const replies: Record<string, object> = {
      "device.hello": { protocol: { major: 1, minor: 1 }, firmware: "fixture-sync-2",
        capabilities: ["sync.fixture.v1", "profile.active", "profile.link", "sync.progress", "telemetry.status"] },
      "device.getState": { activity: "idle", owner: "none", remoteConnected: false, robotBatteryPct: 0,
        remoteBatteryPct: null, companion: { robotId: "4242001", name: "ELXIE Sync Fixture", generation: "1",
          selectionRevision: "7", activeProfileId: "101" } },
      "sync.begin": { syncId: "1", generation: "1", throughRevision: "7", profiles: [] },
      "sync.finish": { statusStreaming: true },
    };
    const data = replies[request.name ?? ""];
    assert.ok(data, request.name);
    return { type: "res", ok: true, data };
  });
  const client = new ProtocolClient(transport, true);
  t.after(() => client.disconnect());
  await client.connect();
  assert.equal(client.supportsProfileLink(), false);
  let committed = false;
  await client.syncMissions("4242001", {
    async load() { return undefined; },
    async commit(next) {
      assert.equal(next.view.robotId, "4242001");
      assert.equal(next.cloudPending, false);
      committed = true;
    },
  }, undefined, async () => assert.fail("Fixture progress reached the cloud upload callback"));
  assert.ok(committed);
  assert.deepEqual(transport.requests.map(r => r.name), ["device.hello", "device.getState", "sync.begin", "sync.finish"]);
});

test("reconnect retries an unanswered hello before reading robot state", async t => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  let dropHello = false;
  const transport = new RobotTransport(request => {
    if (request.name === "device.hello" && dropHello) {
      dropHello = false;
      return;
    }
    return productResponse(request);
  });
  const client = new ProtocolClient(transport);
  t.after(() => client.disconnect());
  await client.connect();
  client.disconnect();

  dropHello = true;
  const reconnect = client.connect();
  await new Promise<void>(resolve => setImmediate(resolve));
  assert.equal(client.isHandshakeComplete(), false);
  assert.equal(transport.requests.at(-1)?.name, "device.hello");
  t.mock.timers.tick(2000);
  await reconnect;
  assert.equal(client.isHandshakeComplete(), true);
  const requests = transport.requests.slice(3);
  assert.deepEqual(requests.map(request => request.name), ["device.hello", "device.hello", "device.getState", "telemetry.subscribe"]);
  assert.notEqual(requests[0].id, requests[1].id);
});

test("an unanswered product hello times out after three attempts", async t => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const transport = new RobotTransport(() => undefined);
  const client = new ProtocolClient(transport);
  t.after(() => client.disconnect());
  const connection = client.connect();
  const rejected = assert.rejects(connection,
    (error: unknown) => error instanceof BleError && error.code === "HELLO_TIMEOUT");
  for (let attempt = 0; attempt < 3; attempt++) {
    await new Promise<void>(resolve => setImmediate(resolve));
    t.mock.timers.tick(2000);
  }
  await rejected;
  assert.equal(client.isConnected(), false);
  assert.equal(client.isHandshakeComplete(), false);
  assert.deepEqual(transport.requests.map(request => request.name), ["device.hello", "device.hello", "device.hello"]);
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
  const stop = watchCompanionState(product, state => assert.equal(state, null), error => errors.push(error));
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

test("state re-reads cannot regress card selection; gaps and conflicts trigger reads, generation resets clear state", async t => {
  const sent: Request[] = [];
  const product = new ProductChannel(async line => { sent.push(JSON.parse(line)); });
  const observed: (CompanionState | null)[] = [];
  const switches: boolean[] = [];
  const errors: unknown[] = [];
  product.open();
  const stop = watchCompanionState(product, (state, switched) => { observed.push(state); switches.push(switched); }, error => errors.push(error));
  t.after(() => { stop(); product.close(); });
  const settle = () => new Promise<void>(resolve => setImmediate(resolve));
  const reply = (generation: string, selectionRevision: string, activeProfileId: string | null) => receive(product, {
    v: 1, type: "res", id: sent.at(-1)!.id, ok: true, data: {
      ...snapshot, companion: { robotId: "real-robot", name: "ELXIE", generation, selectionRevision, activeProfileId },
    },
  });
  const select = (generation: string, selectionRevision: string, activeProfileId: string | null) => receive(product, {
    v: 1, type: "event", name: "profile.changed", data: { generation, selectionRevision, activeProfileId },
  });
  const refresh = () => receive(product, { v: 1, type: "event", name: "device.stateChanged", data: { activity: "idle" } });
  reply("2", "5", "a"); await settle();
  refresh();
  select("2", "6", "b");
  reply("2", "5", "a"); await settle();
  assert.equal(observed.at(-1)?.companion.activeProfileId, "b");
  assert.equal(switches.filter(Boolean).length, 1);

  select("2", "9", null); // Missed revisions require a fresh snapshot.
  assert.equal(observed.at(-1), null);
  reply("2", "9", null); await settle();
  assert.equal(observed.at(-1)?.companion.activeProfileId, null);
  select("2", "9", "conflict");
  reply("2", "9", null); await settle();
  assert.equal(observed.at(-1)?.companion.activeProfileId, null);

  refresh(); reply("3", "0", "new-generation"); await settle();
  assert.equal(observed.at(-2), null);
  assert.equal(observed.at(-1)?.companion.generation, "3");
  assert.equal(switches.at(-1), false);
  const count = observed.length;
  select("2", "999", "old");
  assert.equal(observed.length, count);
  refresh(); reply("2", "999", "old"); await settle();
  reply("3", "0", "new-generation"); await settle();
  assert.equal(observed.at(-1)?.companion.activeProfileId, "new-generation");
  assert.deepEqual(errors, []);
});

test("pet score refreshes from the robot and never carries across a card switch", async t => {
  const sent: Request[] = [];
  const product = new ProductChannel(async line => { sent.push(JSON.parse(line)); });
  const observed: (CompanionState | null)[] = [];
  product.open();
  const stop = watchCompanionState(product, state => observed.push(state), error => assert.fail(String(error)));
  t.after(() => { stop(); product.close(); });
  const settle = () => new Promise<void>(resolve => setImmediate(resolve));
  const reply = (selectionRevision: string, activeProfileId: string, petScore: number) => receive(product, {
    v: 1, type: "res", id: sent.at(-1)!.id, ok: true, data: {
      ...snapshot, companion: { robotId: "real-robot", name: "ELXIE", generation: "2", selectionRevision, activeProfileId, petScore },
    },
  });
  const refresh = () => receive(product, { v: 1, type: "event", name: "device.stateChanged", data: { activity: "idle" } });

  reply("5", "a", 0);
  await settle();
  assert.equal(observed.at(-1)?.companion.petScore, 0);
  refresh();
  reply("5", "a", 1);
  await settle();
  assert.equal(observed.at(-1)?.companion.petScore, 1);

  refresh();
  receive(product, { v: 1, type: "event", name: "profile.changed", data: {
    generation: "2", selectionRevision: "6", activeProfileId: "b",
  } });
  assert.equal(observed.at(-1)?.companion.petScore, null);
  reply("5", "a", 2);
  await settle();
  assert.equal(observed.at(-1)?.companion.activeProfileId, "b");
  assert.equal(observed.at(-1)?.companion.petScore, null);
  reply("6", "b", 63);
  await settle();
  assert.equal(observed.at(-1)?.companion.petScore, 63);
});

test("generation changes during a pending read retry once and never expose an old-generation snapshot", async t => {
  const requests: Request[] = [];
  const product = new ProductChannel(async line => { requests.push(JSON.parse(line)); });
  product.open();
  const observed: (CompanionState | null)[] = [];
  const errors: unknown[] = [];
  const stop = watchCompanionState(product, state => observed.push(state), error => errors.push(error));
  t.after(() => { stop(); product.close(); });
  receive(product, { v: 1, type: "event", name: "profile.changed", data: {
    generation: "4", selectionRevision: "1", activeProfileId: "fresh",
  } });
  const reply = () => receive(product, { v: 1, type: "res", id: requests.at(-1)!.id, ok: true, data: {
    ...snapshot, companion: { robotId: "real-robot", name: "ELXIE", generation: "3", selectionRevision: "99", activeProfileId: "stale" },
  } });
  reply(); await new Promise<void>(resolve => setImmediate(resolve));
  assert.equal(requests.length, 2);
  reply(); await new Promise<void>(resolve => setImmediate(resolve));
  assert.deepEqual(observed, [null]);
  assert.equal(errors.length, 1);
  assert.equal(requests.length, 2);
});

test("disconnect during the initial companion read settles connect and clears the watcher", async () => {
  const transport = new RobotTransport(request => request.name === "device.hello" ? { type: "res", ok: true, data: {
    protocol: { major: 1, minor: 1 }, firmware: "p3", capabilities: ["profile.active"],
  } } : undefined);
  const client = new ProtocolClient(transport);
  let settled = false;
  const connection = client.connect().finally(() => { settled = true; });
  const rejected = assert.rejects(connection, error => error instanceof BleError && error.code === "DISCONNECTED");
  await new Promise<void>(resolve => setImmediate(resolve));
  assert.equal(transport.requests.at(-1)?.name, "device.getState");
  client.disconnect();
  await new Promise<void>(resolve => setImmediate(resolve));
  assert.equal(settled, true);
  await rejected;
});

function linkingTransport(link: (request: Request) => object | undefined, capabilities = ["profile.active", "profile.link"]) {
  return new RobotTransport(request => {
    if (request.name === "device.hello") return { type: "res", ok: true, data: {
      protocol: { major: 1, minor: 1 }, firmware: "pass1", capabilities,
    } };
    if (request.name === "device.getState") return { type: "res", ok: true, data: { ...snapshot, companion: {
      robotId: "real-robot", name: "ELXIE", generation: "1", selectionRevision: "0", activeProfileId: null,
    } } };
    return link(request);
  });
}

test("profile linking requires an advertised capability and the matching connected robot", async t => {
  const transport = linkingTransport(() => assert.fail("Link command sent without capability"), ["profile.active"]);
  const client = new ProtocolClient(transport);
  t.after(() => client.disconnect());
  await client.connect();
  assert.equal(client.supportsProfileLink(), false);
  await assert.rejects(client.beginProfileLink("real-robot"), error => bleErrorCode(error) === "UNSUPPORTED");
  const enabled = new ProtocolClient(linkingTransport(() => assert.fail("Link sent to wrong robot")));
  t.after(() => enabled.disconnect());
  await enabled.connect();
  assert.equal(enabled.supportsProfileLink(), true);
  await assert.rejects(enabled.beginProfileLink("another-robot"), error => bleErrorCode(error) === "UNAUTHORIZED");
  enabled.disconnect();
  assert.equal(enabled.supportsProfileLink(), false);
});

test("a lost durable link reply is retried with the identical saved tuple after reconnect", async t => {
  let committed: unknown;
  let loseReply = true;
  const input = { linkId: "saved-link", profileId: "8542", name: "Maya" };
  const transport = linkingTransport(request => {
    if (request.name === "profile.beginLink") return { type: "res", ok: true, data: { linkId: input.linkId, cardId: "physical-card" } };
    assert.equal(request.name, "profile.link");
    assert.deepEqual(request.data, input);
    if (!committed) committed = request.data; // durable firmware write precedes reply
    assert.deepEqual(request.data, committed);
    return loseReply ? undefined : { type: "res", ok: true, data: { profileId: input.profileId, cardId: "physical-card" } };
  });
  const client = new ProtocolClient(transport);
  t.after(() => client.disconnect());
  await client.connect();
  assert.deepEqual(await client.beginProfileLink("real-robot"), { linkId: input.linkId, cardId: "physical-card" });
  const pending = client.linkProfile("real-robot", input, "physical-card");
  const rejected = assert.rejects(pending, error => bleErrorCode(error) === "DISCONNECTED");
  client.disconnect();
  await rejected;
  assert.deepEqual(committed, input);
  loseReply = false;
  await client.connect();
  assert.deepEqual(await client.linkProfile("real-robot", input, "physical-card"), { profileId: input.profileId, cardId: "physical-card" });
  assert.equal(transport.requests.filter(request => request.name === "profile.beginLink").length, 1);
  assert.equal(transport.requests.filter(request => request.name === "profile.link").length, 2);
  assert.ok(transport.requests.every(request => !request.name?.startsWith("sync.fixture") && !request.name?.startsWith("activity.")));
});

test("mismatched durable replies cannot confirm a reserved card or profile", async t => {
  for (const result of [{ profileId: "99", cardId: "card" }, { profileId: "42", cardId: "other" }]) {
    const client = new ProtocolClient(linkingTransport(() => ({ type: "res", ok: true, data: result })));
    t.after(() => client.disconnect());
    await client.connect();
    await assert.rejects(client.linkProfile("real-robot", { linkId: "link", profileId: "42", name: "Maya" }, "card"),
      error => bleErrorCode(error) === "INVALID_RESPONSE");
  }
});

test("card linking preserves every firmware error and supplies actionable parent messages", async t => {
  for (const code of ["CARD_NOT_PRESENT", "CARD_CHANGED", "CARD_IN_USE", "PROFILE_LIMIT", "LINK_EXPIRED", "INVALID_PROFILE", "STORAGE_FAILURE", "BUSY"]) {
    const client = new ProtocolClient(linkingTransport(() => ({ type: "res", ok: false, error: { code, retryable: false } })));
    t.after(() => client.disconnect());
    await client.connect();
    const operation = code === "CARD_NOT_PRESENT" ? client.beginProfileLink("real-robot")
      : client.linkProfile("real-robot", { linkId: "link", profileId: "42", name: "Maya" }, "card");
    await assert.rejects(operation, error => bleErrorCode(error) === code);
    const message = bleErrorMessage(new ProductResponseError(code, false));
    assert.ok(message.length > 30);
    assert.doesNotMatch(message, /Couldn’t connect/);
  }
});

test("Scenario #3 accepts hello 1.1, gates sync.progress, skips P3 status subscription, and ignores card changes while paging", async t => {
  let cache: import("./missionSync").MissionCache | undefined;
  let confirmed = false;
  const transport = new RobotTransport(request => {
    if (request.name === "device.hello") return { type: "res", ok: true, data: {
      protocol: { major: 1, minor: 1 }, firmware: "1.1", capabilities: ["profile.active", "sync.progress", "telemetry.status"],
    } };
    if (request.name === "device.getState") return { type: "res", ok: true, data: { ...snapshot,
      companion: { robotId: "robot", name: "ELXIE", generation: "2", selectionRevision: "1", activeProfileId: "101" },
    } };
    if (request.name === "sync.begin") return { type: "res", ok: true, data: {
      syncId: "sync", generation: "2", throughRevision: "4", profiles: ["101", "202"].map(profileId => ({ profileId, mode: "snapshot", recordCount: 1, unlockedAdventures: [1] })),
    } };
    if (request.name === "sync.page") {
      transport.emit({ v: 1, type: "event", name: "profile.changed", data: { generation: "2", selectionRevision: "2", activeProfileId: "202" } });
      return { type: "res", ok: true, data: { ...(request.data as object), record: {
        missionId: "1.1", revision: "4", bestStars: 1, objectives: { completion: false, anotherApproach: false, bonus: true },
      } } };
    }
    if (request.name === "sync.finish") {
      assert.equal(cache?.view.profiles.length, 2);
      return { type: "res", ok: true, data: { statusStreaming: true } };
    }
    if (request.name === "sync.ackCloud") { assert.equal(confirmed, true); return { type: "res", ok: true, data: request.data }; }
    throw new Error("Unexpected P3 request: " + request.name);
  });
  const client = new ProtocolClient(transport);
  t.after(() => client.disconnect());
  await client.connect();
  assert.equal(client.supportsMissionSync(), true);
  await client.syncMissions("robot", {
    async load() { return cache && structuredClone(cache); },
    async commit(next, previous) { assert.deepEqual(cache, previous); cache = structuredClone(next); },
  }, () => true, async view => { confirmed = true; return view.profiles.map(p => ({ generation: view.generation, profileId: p.profileId, throughRevision: p.revision })); });
  assert.deepEqual(cache?.view.profiles.map(p => p.profileId), ["101", "202"]);
  assert.deepEqual(cache?.pendingCloud, []);
  assert.equal(transport.requests.some(r => r.name === "telemetry.subscribe"), false);
  assert.equal(transport.requests.some(r => r.name?.startsWith("control.")), false);
});

test("Scenario #3 sends no sync request without sync.progress capability", async t => {
  const transport = new RobotTransport(productResponse);
  const client = new ProtocolClient(transport);
  t.after(() => client.disconnect());
  await client.connect();
  assert.equal(client.supportsMissionSync(), false);
  await assert.rejects(client.syncMissions("robot", {
    async load() { assert.fail("cache read without capability"); }, async commit() { assert.fail("cache written without capability"); },
  }), /sync.progress/);
  assert.equal(transport.requests.some(r => r.name?.startsWith("sync.")), false);
});
