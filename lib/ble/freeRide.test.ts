import assert from "node:assert/strict";
import test from "node:test";
import valid from "@elxie/product-contract/valid.json";
import invalid from "@elxie/product-contract/invalid.json";
import { LineReader } from "./lineReader";
import { encode, maxFrameBytes, validFrame } from "./product";
import { FreeRide, initialRide } from "./freeRide";
import { ProductChannel } from "./productChannel";
import { helloDevice } from "./deviceState";
import { ProductResponseError, bleErrorMessage } from "./errors";

function read(lines: string) {
  const out: string[] = [];
  const reader = new LineReader(maxFrameBytes);
  for (const byte of new TextEncoder().encode(lines)) {
    reader.push(new DataView(Uint8Array.of(byte).buffer), line => out.push(line));
  }
  return out;
}

test("all firmware examples pass in the correct direction and all invalid examples fail", () => {
  for (const item of valid) {
    const { frame, note, to } = item;
    const from = frame.type === "res" || frame.type === "event" || frame.name?.startsWith("telemetry.") && frame.type === "stream" ? "robot" : "app";
    assert.equal(validFrame(frame, from, to), true, note);
    assert.equal(validFrame(frame, from === "app" ? "robot" : "app", to), false, note);
    if (from === "app") assert.deepEqual(JSON.parse(encode(frame.name!, frame.data!, frame.id)), frame);
  }
  for (const { note, frame, raw, to } of invalid) {
    if (raw === "@OVERSIZE") assert.deepEqual(read(" ".repeat(510) + "{}\n"), []);
    else if (raw) {
      let parsed: unknown;
      try { parsed = JSON.parse(raw); }
      catch { continue; }
      assert.equal(validFrame(parsed, "app"), false, note);
      assert.equal(validFrame(parsed, "robot"), false, note);
    }
    else {
      assert.equal(validFrame(frame, "app", to), false, note);
      assert.equal(validFrame(frame, "robot", to), false, note);
    }
  }
});

test("split UTF-8, frame boundaries, overflow recovery and byte limits", () => {
  assert.deepEqual(read("🐾\n" + "x".repeat(511) + "\n" + "x".repeat(600) + "\n{}\n"), ["🐾", "x".repeat(511), "{}"]);
  assert.throws(() => encode("control.stop", { future: "🐾".repeat(120) }, "a"));
  assert.throws(() => encode("control.stop", {}, "x".repeat(65)));
});

function simulation(enabled = true, onDrive?: () => Promise<void> | undefined) {
  const sent: { name: string; data: Record<string, unknown>; current: () => boolean; urgent: boolean }[] = [];
  let state = initialRide;
  const replies = new Map<string, object>();
  const errors = new Map<string, string>();
  for (const item of valid) {
    if (!item.since && item.to && item.frame.ok) replies.set(item.to, item.frame.data!);
  }
  replies.set("telemetry.unsubscribe", {});
  replies.set("feedback.honk", {});
  replies.set("feedback.setLedColor", {});
  const product = new ProductChannel(async (raw, current, urgent) => {
    const frame = JSON.parse(raw);
    sent.push({ ...frame, current, urgent });
    if (frame.name === "control.drive" && onDrive) await onDrive();
    const code = errors.get(frame.name);
    if (code) {
      product.receiveLine(JSON.stringify({ v: 1, type: "res", id: frame.id, ok: false, error: { code, retryable: false } }));
      return;
    }
    const data = replies.get(frame.name);
    if (data) product.receiveLine(JSON.stringify({ v: 1, type: "res", id: frame.id, ok: true, data }));
  });
  product.open();
  const ride = new FreeRide(product, enabled);
  ride.onChange = next => { state = next; };
  return {
    ride, replies, errors, product, sent, get state() { return state; }, names: () => sent.map(s => s.name),
    receive: (frame: object) => product.receiveLine(JSON.stringify(frame)),
    connect: async () => { await ride.connect((await helloDevice(product)).capabilities); },
    reconnect: async () => { product.open(); await ride.connect((await helloDevice(product)).capabilities); },
    disconnect: () => { product.close(); ride.disconnect(); },
  };
}

test("monitor-only connection, stale confirmation, universal stop and incompatible firmware", async t => {
  for (const enabled of [false, true]) {
    const sim = simulation(enabled);
    t.after(sim.disconnect);
    await sim.connect();
    assert.equal(await sim.ride.confirmControl(enabled ? "remote" : "app"), false);
    sim.ride.steer(1, 1);
    await sim.ride.stop();
    assert.deepEqual(sim.names(), ["device.hello", "device.getState", "telemetry.subscribe", "control.stop"]);
    assert.equal(sim.sent.at(-1)?.urgent, true);
    await assert.rejects(sim.ride.feedback("feedback.honk", {}));
  }
  const sim = simulation();
  sim.replies.set("device.hello", { firmware: "3", capabilities: [], protocol: { major: 2, minor: 0 } });
  await assert.rejects(sim.connect(), /VERSION_MISMATCH/);
  assert.deepEqual(sim.names(), ["device.hello"]);
});

test("confirmed grant, held input, idle keepalive, feedback and confirmed release", async t => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const sim = simulation();
  t.after(sim.disconnect);
  sim.replies.set("control.acquire", { sessionId: "s", previousOwner: "remote", leaseMs: 300, sessionIdleMs: 1200 });
  await sim.connect();
  await sim.ride.confirmControl("app");
  assert.deepEqual(sim.names().slice(-2), ["activity.startFreeRide", "control.acquire"]);
  t.mock.timers.tick(600);
  assert.deepEqual(sim.sent.at(-1)?.data, { sessionId: "s", seq: 0, x: 0, y: 0 });
  await new Promise(resolve => setImmediate(resolve));
  sim.ride.steer(0.35, -0.8);
  const drive = sim.sent.at(-1)!;
  assert.deepEqual(drive.data, { sessionId: "s", seq: 1, x: 350, y: -800 });
  await new Promise(resolve => setImmediate(resolve));
  t.mock.timers.tick(75);
  assert.equal(sim.sent.at(-1)?.data.seq, 2);
  sim.ride.releaseSteering();
  assert.equal(drive.current(), false);
  assert.equal(sim.names().at(-1), "control.stop");
  await flush(); // Feedback waits for the stop acknowledgement.
  await sim.ride.feedback("feedback.honk", {});
  await sim.ride.feedback("feedback.setLedColor", { r: 0, g: 255, b: 1 });
  assert.equal(await sim.ride.confirmControl("app"), false);
  assert.equal(sim.state.driving, true);
  assert.equal(await sim.ride.confirmControl("remote"), true);
  assert.equal(sim.state.driving, false);
  assert.equal(sim.state.owner, "remote");
  t.mock.timers.tick(1500);
  assert.equal(sim.names().at(-1), "control.release");
});

test("remote-started Free Ride stays remote-owned until confirmation; release follows the reported owner", async t => {
  for (const owner of ["remote", "none"] as const) {
    const sim = simulation();
    t.after(sim.disconnect);
    sim.replies.set("device.getState", { ...initialRide, activity: "freeRide", owner: "remote",
      remoteConnected: true, robotBatteryPct: 80, remoteBatteryPct: 60 });
    sim.replies.set("control.release", { activity: "idle", owner });
    await sim.connect();
    sim.ride.resume();
    sim.ride.steer(1, 0);
    assert.equal(sim.state.owner, "remote");
    assert.ok(!sim.names().includes("control.acquire"));
    assert.equal(await sim.ride.confirmControl("app"), true);
    assert.equal(sim.state.owner, "app");
    assert.ok(!sim.names().includes("activity.startFreeRide"));
    assert.equal(await sim.ride.confirmControl("remote"), true);
    assert.equal(sim.state.owner, owner);
    assert.equal(sim.state.activity, "idle");
    assert.equal(sim.state.driving, false);
    assert.equal(await sim.ride.confirmControl("remote"), false);
  }
});

test("a held drag crosses centre without losing capture, and releasing still sends stop", async t => {
  const pendingDrive = Promise.withResolvers<void>();
  let firstDrive = true;
  const sim = simulation(true, () => {
    if (!firstDrive) return;
    firstDrive = false;
    return pendingDrive.promise;
  });
  const { ride } = sim;
  t.after(sim.disconnect);
  await sim.connect();
  await ride.confirmControl("app");
  const reset = sim.state.reset;

  ride.steer(1, 0);
  const right = sim.sent.at(-1)!;
  ride.steer(0, 0);
  ride.steer(-1, 0);
  assert.equal(right.current(), false);
  assert.equal(sim.state.reset, reset);
  assert.ok(!sim.names().includes("control.stop"));

  pendingDrive.resolve();
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(sim.sent.filter(frame => frame.name === "control.drive").map(frame => frame.data.x), [1000, 0, -1000]);
  assert.equal(sim.state.reset, reset);

  ride.releaseSteering();
  assert.equal(sim.names().at(-1), "control.stop");
  assert.equal(sim.state.reset, reset + 1);
});

test("lifting at centre sends stop even while the neutral write is pending", async t => {
  const neutralWrite = Promise.withResolvers<void>();
  let driveCount = 0;
  const sim = simulation(true, () => ++driveCount === 2 ? neutralWrite.promise : undefined);
  const { ride } = sim;
  t.after(sim.disconnect);
  await sim.connect();
  await ride.confirmControl("app");
  ride.steer(1, 0);
  await new Promise(resolve => setImmediate(resolve));
  ride.steer(0, 0);
  const neutral = sim.sent.at(-1)!;
  assert.equal(neutral.data.x, 0);

  ride.releaseSteering();
  assert.equal(neutral.current(), false);
  assert.equal(sim.names().at(-1), "control.stop");
  neutralWrite.resolve();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(sim.names().at(-1), "control.stop");
});

test("old samples, invalid readings, stop, owner loss and disconnect", async t => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const sim = simulation();
  const { ride } = sim;
  t.after(sim.disconnect);
  await sim.connect();
  const emit = (note: string) => sim.receive(valid.find(f => f.note === note)!.frame);
  emit("status telemetry");
  assert.equal(sim.state.remoteBatteryPct, 55);
  emit("sensor telemetry");
  assert.equal(Boolean(sim.state.sensors), false);
  ride.openPage();
  await new Promise(resolve => setImmediate(resolve));
  await ride.confirmControl("app");
  emit("sensor telemetry, no echo and no magnetometer");
  assert.equal(sim.state.sensors?.distanceMm, null);
  emit("sensor telemetry");
  assert.equal(sim.state.sensors?.seq, 805);
  emit("sensor telemetry, old sample and no motion sensor");
  assert.equal(sim.state.stale, true);
  ride.steer(1, 0);
  const drive = sim.sent.at(-1)!;
  const reset = sim.state.reset;
  emit("stopped event"); // leaseExpired: the queued drive is cancelled, the grip is kept
  assert.equal(drive.current(), false);
  assert.equal(sim.state.reset, reset);
  emit("owner event: handed back");
  assert.equal(sim.state.driving, false);
  ride.steer(1, 1);
  t.mock.timers.tick(5500);
  assert.equal(sim.sent.at(-1), drive);
  assert.equal(sim.state.robotBatteryPct, null);
  sim.disconnect();
  assert.deepEqual(sim.state, initialRide);
});

test("timed-out acquire queries state and ignores a late grant", async t => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const sim = simulation();
  t.after(sim.disconnect);
  sim.replies.delete("control.acquire");
  await sim.connect();
  const grant = sim.ride.confirmControl("app");
  await new Promise(resolve => setImmediate(resolve));
  t.mock.timers.tick(4000);
  await grant;
  sim.receive({ ...valid.find(f => f.note === "acquire ack")!.frame, id: "p5" });
  sim.ride.steer(1, 1);
  assert.deepEqual(sim.names().slice(-2), ["control.acquire", "device.getState"]);
  assert.equal(sim.state.driving, false);
});

test("Web Bluetooth handles split notifications and reconnects after manual disconnect or link loss", async t => {
  const { ProtocolClient } = await import("./protocolClient");
  const { BleTransport } = await import("./transport");
  const { BLE_SERVICE_UUID, BLE_TX_CHARACTERISTIC_UUID } = await import("./constants");
  const writes: string[] = [];
  let notificationSetup: (() => Promise<void>) | undefined;
  const tx = Object.assign(new EventTarget(), {
    value: new DataView(new ArrayBuffer(0)),
    async startNotifications() { await notificationSetup?.(); },
    async writeValue() { throw new Error("Unexpected TX write"); },
  });
  function notifyLine(line: string, chunkSize = 20) {
    const bytes = new TextEncoder().encode(line + "\n");
    for (let offset = 0; offset < bytes.length; offset += chunkSize) {
      tx.value = new DataView(bytes.slice(offset, offset + chunkSize).buffer);
      tx.dispatchEvent(new Event("characteristicvaluechanged"));
    }
  }
  let writeBuffer = "";
  const writeMode: { intercept?: (text: string) => Promise<void> } = {};
  const rx = Object.assign(new EventTarget(), {
    value: null,
    async startNotifications() { return this; },
    async writeValue(bytes: BufferSource) {
      const fragment = new TextDecoder().decode(bytes);
      if (writeMode.intercept) return writeMode.intercept(fragment);
      writeBuffer += fragment;
      if (!writeBuffer.endsWith("\n")) return;
      const { id, type, name } = JSON.parse(writeBuffer);
      writeBuffer = "";
      writes.push(name ?? type);
      const reply = valid.find(item => item.to === name && item.frame.ok)!;
      // Split every UTF-8 byte of the product response across notifications.
      notifyLine(JSON.stringify({ ...reply.frame, id }), 1);
    },
  });
  const device = Object.assign(new EventTarget(), {
    name: "ELXIE 🤖",
    gatt: {
      connected: false,
      async connect() { this.connected = true; return this; },
      disconnect() { this.connected = false; },
      async getPrimaryService(uuid: string) {
        if (uuid !== BLE_SERVICE_UUID) throw new Error("Optional service absent");
        return { async getCharacteristic(id: string) { return id === BLE_TX_CHARACTERISTIC_UUID ? tx : rx; } };
      },
    },
  });
  const original = Object.getOwnPropertyDescriptor(globalThis, "navigator");
  Object.defineProperty(globalThis, "navigator", { configurable: true, value: {
    bluetooth: { requestDevice: async () => device },
  } });
  const transport = new BleTransport();
  const client = new ProtocolClient(transport);
  t.after(() => {
    client.disconnect();
    if (original) Object.defineProperty(globalThis, "navigator", original);
    else Reflect.deleteProperty(globalThis, "navigator");
  });
  let state = initialRide;
  client.ride.onChange = next => { state = next; };
  const identity = await client.connect();
  assert.equal(identity?.name, "ELXIE 🤖");
  assert.deepEqual(writes, ["device.hello", "device.getState", "telemetry.subscribe"]);
  const status = valid.find(item => item.note === "status telemetry")!.frame;
  const oversized = { ...status, data: { ...status.data, robotBatteryPct: 99, padding: "x".repeat(512) } };
  const batteries: (number | null)[] = [];
  client.ride.onChange = next => { state = next; batteries.push(next.robotBatteryPct); };
  notifyLine(`${JSON.stringify(oversized)}\n{"v":1,\n${JSON.stringify(status)}`);
  assert.deepEqual(batteries, [76]);
  assert.equal(state.robotBatteryPct, 76);

  const fragments: string[] = [];
  const started = Promise.withResolvers<void>();
  const finishFirstFragment = Promise.withResolvers<void>();
  writeMode.intercept = async fragment => {
    fragments.push(fragment);
    if (fragments.length === 1) {
      started.resolve();
      await finishFirstFragment.promise;
    }
  };
  const inProgress = transport.write("in progress", 4);
  await started.promise;
  let current = true;
  const obsolete = assert.rejects(transport.write("queued drive", 4, () => current), /obsolete/);
  const ordinary = transport.write("ordinary", 4);
  current = false;
  const stop = transport.write("stop", 4, undefined, true);
  finishFirstFragment.resolve();
  await Promise.all([inProgress, obsolete, ordinary, stop]);
  assert.equal(fragments.join(""), "in progress\nstop\nordinary\n");

  delete writeMode.intercept;
  client.disconnect();
  assert.equal(client.isHandshakeComplete(), false);
  const setupWrites = ["device.hello", "device.getState", "telemetry.subscribe"];
  await client.connect();
  assert.equal(client.isHandshakeComplete(), true);
  assert.deepEqual(writes.splice(0), [...setupWrites, ...setupWrites]);

  const loseLink = () => {
    device.gatt.disconnect();
    device.dispatchEvent(new Event("gattserverdisconnected"));
  };
  loseLink();
  assert.equal(client.isHandshakeComplete(), false);
  assert.deepEqual(state, initialRide);

  const notificationsStarted = Promise.withResolvers<void>();
  const finishNotifications = Promise.withResolvers<void>();
  notificationSetup = () => {
    notificationsStarted.resolve();
    return finishNotifications.promise;
  };
  const connectionStates: boolean[] = [];
  client.onConnectionChange(connected => connectionStates.push(connected));
  const interrupted = assert.rejects(client.connect(), { code: "DISCONNECTED" });
  await notificationsStarted.promise;
  loseLink();
  assert.deepEqual(connectionStates, [false]);
  finishNotifications.resolve();
  await interrupted;
  assert.deepEqual(writes, []);

  notificationSetup = undefined;
  await client.connect();
  assert.equal(client.isHandshakeComplete(), true);
  assert.deepEqual(writes, setupWrites);
  assert.deepEqual(connectionStates, [false, true]);
});

test("Back stops all drive frames until cancellation with fresh input or confirmed release", async t => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const sim = simulation();
  const { ride } = sim;
  t.after(sim.disconnect);
  await sim.connect();
  await ride.confirmControl("app");
  ride.steer(0.5, 1);
  const moving = sim.sent.at(-1)!;
  await ride.pauseForExit();
  assert.equal(moving.current(), false);
  assert.equal(sim.names().at(-1), "control.stop");
  assert.equal(sim.state.driving, true);
  const stoppedCount = sim.sent.length;
  t.mock.timers.tick(5000);
  assert.equal(sim.sent.length, stoppedCount);
  assert.ok(!sim.names().includes("control.release"));
  await new Promise(resolve => setImmediate(resolve));
  ride.steer(-1, 0);
  assert.equal(sim.sent.length, stoppedCount);
  ride.resume();
  ride.steer(-1, 0);
  assert.equal(sim.sent.at(-1)?.data.x, -1000);
  await ride.pauseForExit();
  assert.equal(await ride.confirmControl("remote"), true);
  assert.deepEqual(sim.names().slice(-2), ["control.stop", "control.release"]);
  assert.equal(sim.state.driving, false);
});

test("page or tab exit requires confirmed release, a new session and fresh input on re-entry", async t => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const pending = Promise.withResolvers<void>();
  const sim = simulation(true, () => pending.promise);
  t.after(sim.disconnect);
  await sim.connect();
  await sim.ride.confirmControl("app");
  sim.ride.steer(1, 1);
  const oldDrive = sim.sent.at(-1)!;
  sim.ride.leave();
  assert.equal(oldDrive.current(), false);
  assert.equal(sim.state.exited, true);
  assert.equal(sim.names().at(-1), "control.stop");
  const count = sim.sent.length;
  sim.ride.resume();
  sim.ride.steer(-1, -1);
  pending.resolve();
  await new Promise(resolve => setImmediate(resolve));
  t.mock.timers.tick(6000);
  assert.equal(sim.sent.length, count);
  assert.equal(await sim.ride.confirmControl("app"), false);
  assert.ok(!sim.names().includes("control.release"));
  assert.equal(await sim.ride.confirmControl("remote"), true);
  assert.equal(sim.state.exited, false);
  sim.replies.set("control.acquire", { sessionId: "new", previousOwner: "remote", leaseMs: 300, sessionIdleMs: 10000 });
  assert.equal(await sim.ride.confirmControl("app"), true);
  assert.equal(sim.names().at(-1), "control.acquire");
  sim.ride.steer(0, -1);
  assert.equal(sim.sent.at(-1)?.data.sessionId, "new");
  assert.equal(sim.sent.at(-1)?.data.y, -1000);
  assert.equal(oldDrive.current(), false);
});

test("disconnect and session expiry revoke input without automatic reacquisition", async t => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  for (const reason of ["sessionExpired", "disconnected"] as const) {
    const sim = simulation();
    t.after(sim.disconnect);
    await sim.connect();
    await sim.ride.confirmControl("app");
    sim.ride.steer(1, 0);
    const old = sim.sent.at(-1)!;
    if (reason === "disconnected") {
      sim.disconnect();
      await sim.reconnect();
    } else {
      sim.receive({ v: 1, type: "event", name: "control.ownerChanged", data: { owner: "remote", reason } });
      sim.receive({ v: 1, type: "event", name: "device.stateChanged", data: { activity: "idle" } });
    }
    assert.equal(old.current(), false);
    assert.equal(sim.state.driving, false);
    const count = sim.sent.length;
    sim.ride.resume();
    sim.ride.steer(1, 0);
    t.mock.timers.tick(10000);
    assert.equal(sim.sent.length, count);
    assert.equal(sim.names().filter(name => name === "control.acquire").length, 1);
    sim.replies.set("control.acquire", { sessionId: "fresh", previousOwner: "remote", leaseMs: 300, sessionIdleMs: 10000 });
    assert.equal(await sim.ride.confirmControl("app"), true);
    assert.equal(sim.names().at(-1), "control.acquire");
    await new Promise(resolve => setImmediate(resolve));
    sim.ride.steer(0.5, 0);
    assert.equal(sim.sent.at(-1)?.data.sessionId, "fresh");
    sim.disconnect();
  }
});

test("acquire and release error codes clear input, reconcile state and never retry control", async t => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  for (const [operation, codes] of [
    ["activity.startFreeRide", ["INVALID_STATE", "BUSY"]],
    ["control.acquire", ["INVALID_STATE", "BUSY", "CONTROL_DENIED", "SAFETY_RESTRICTED"]],
    ["control.release", ["INVALID_STATE", "CONTROL_DENIED", "SESSION_EXPIRED"]],
  ] as const) {
    for (const code of codes) {
      const sim = simulation();
      t.after(sim.disconnect);
      await sim.connect();
      if (operation === "control.release") {
        await sim.ride.confirmControl("app");
        sim.ride.steer(1, 0);
      }
      sim.errors.set(operation, code);
      assert.equal(await sim.ride.confirmControl(operation === "control.release" ? "remote" : "app"), false);
      assert.equal(sim.state.error, bleErrorMessage(new ProductResponseError(code, false), "control"));
      assert.equal(sim.state.driving, false);
      assert.equal(sim.state.busy, false);
      assert.equal(sim.names().at(-1), "device.getState");
      assert.equal(sim.names().filter(name => name === operation).length, 1);
      const count = sim.sent.length;
      sim.ride.steer(1, 1);
      sim.ride.resume();
      t.mock.timers.tick(10000);
      assert.equal(sim.sent.length, count);
      sim.disconnect();
    }
  }
});

test("P3 connect and pending sync never acquire control or delay urgent stop", async t => {
  const sim = simulation();
  t.after(sim.disconnect);
  const hello = sim.replies.get("device.hello") as { capabilities: string[] };
  sim.replies.set("device.hello", { ...hello, capabilities: [...hello.capabilities, "sync.progress"] });
  await sim.connect();
  sim.ride.resume();
  sim.ride.leave();
  assert.ok(!sim.names().includes("activity.startFreeRide"));
  assert.ok(!sim.names().includes("control.acquire"));
  assert.ok(!sim.sent.some(frame => frame.name === "telemetry.subscribe" && (frame.data.groups as string[]).includes("status")));
  sim.replies.delete("sync.begin");
  const sync = assert.rejects(sim.product.request("sync.begin", { generation: null, cursors: [] }));
  assert.equal(await sim.ride.confirmControl("app"), true);
  sim.ride.steer(1, 0);
  await sim.ride.pauseForExit();
  assert.equal(sim.names().at(-1), "control.stop");
  assert.equal(sim.sent.at(-1)?.urgent, true);
  assert.equal(sim.product.hasPending("sync.begin"), true);
  assert.equal(await sim.ride.confirmControl("remote"), true);
  sim.disconnect();
  await sync;
});

test("leaving while an acquire is pending cannot activate the joystick", async t => {
  const sim = simulation();
  t.after(sim.disconnect);
  sim.replies.delete("control.acquire");
  await sim.connect();
  const request = sim.ride.confirmControl("app");
  await new Promise(resolve => setImmediate(resolve));
  const acquire = sim.sent.at(-1)!;
  sim.ride.pauseForExit();
  assert.equal(acquire.current(), false);
  sim.receive({ ...valid.find(f => f.note === "acquire ack")!.frame, id: "p5" });
  assert.equal(await request, false);
  assert.equal(sim.state.driving, false);
  assert.deepEqual(sim.names().slice(-2), ["control.release", "device.getState"]);
});

const flush = () => new Promise(resolve => setImmediate(resolve));
const sensorFrame = (seq = 1, fields = {}) => ({
  v: 1, type: "stream", name: "telemetry.sensors", data: {
    seq, uptimeMs: seq * 200, distanceMm: 420, distanceValid: true,
    headingDeg: 90, headingValid: true, obstacleFrontLeft: true, obstacleFrontRight: false,
    suddenMotion: true, motionValid: true, touchActive: true, sampleAgeMs: 0, ...fields,
  },
});
const sensorRequests = (sim: ReturnType<typeof simulation>) => sim.sent.filter(frame =>
  frame.name.startsWith("telemetry.") && (frame.data.groups as string[])?.includes("sensors"));

test("drive clamps and rounds wire coordinates, rejects invalid input and wraps sequence", async t => {
  const sim = simulation();
  t.after(sim.disconnect);
  await sim.connect();
  await sim.ride.confirmControl("app");
  const before = sim.sent.length;
  sim.ride.steer(NaN, 1);
  sim.ride.steer(0, Infinity);
  assert.equal(sim.sent.length, before);
  // Seed the boundary without sending 65,535 physical writes.
  Reflect.set(sim.ride, "sequence", 65535);
  sim.ride.steer(2, -0.1236);
  assert.deepEqual(sim.sent.at(-1)?.data, { sessionId: "s17", seq: 65535, x: 1000, y: -124 });
  await flush();
  sim.ride.steer(0, 0);
  assert.equal(sim.sent.at(-1)?.data.seq, 0);
  assert.equal(sim.sent.at(-1)?.data.x, 0);
  assert.equal(sim.sent.at(-1)?.data.y, 0);
});

test("stop blocks input and keepalives until acknowledgement; lost stop never replays drive", async t => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  for (const lost of [false, true]) {
    const sim = simulation();
    t.after(sim.disconnect);
    await sim.connect();
    await sim.ride.confirmControl("app");
    sim.ride.steer(0, 1);
    const drive = sim.sent.at(-1)!;
    await flush();
    sim.replies.delete("control.stop");
    const stopped = sim.ride.stop();
    const request = sim.sent.at(-1)! as typeof sim.sent[number] & { id: string };
    assert.equal(request.urgent, true);
    assert.equal(drive.current(), false);
    const count = sim.sent.length;
    sim.ride.steer(1, 1);
    t.mock.timers.tick(1000);
    await flush();
    assert.equal(sim.sent.length, count);
    if (lost) t.mock.timers.tick(3000);
    else sim.receive({ v: 1, type: "res", id: request.id, ok: true, data: {} });
    await stopped;
    sim.receive({ v: 1, type: "res", id: request.id, ok: true, data: {} });
    const settled = sim.sent.length;
    if (lost) {
      assert.equal(sim.names().at(-1), "device.getState");
      assert.equal(sim.state.driving, false);
      sim.ride.steer(1, 1);
      assert.equal(sim.sent.length, settled);
    } else {
      assert.equal(sim.state.driving, true);
      sim.ride.steer(1, 0);
      assert.equal(sim.sent.length, settled + 1);
      assert.equal(sim.sent.at(-1)?.data.y, 0);
    }
    sim.disconnect();
  }
});

test("elapsed motion lease discards the held gesture; elapsed idle session requires acquisition", async t => {
  let now = 0;
  t.mock.method(performance, "now", () => now);
  const sim = simulation();
  t.after(sim.disconnect);
  sim.replies.set("control.acquire", { sessionId: "clock", previousOwner: "remote", leaseMs: 300, sessionIdleMs: 1200 });
  await sim.connect();
  await sim.ride.confirmControl("app");
  sim.ride.steer(0, 1);
  await flush();
  now = 300;
  sim.ride.steer(1, 1);
  assert.equal(sim.names().at(-1), "control.stop");
  await flush();
  const count = sim.sent.filter(frame => frame.name === "control.drive").length;
  assert.equal(count, 1);
  sim.ride.steer(1, 0); // Fresh gesture after stop acknowledgement.
  await flush();
  assert.equal(sim.sent.at(-1)?.data.y, 0);
  now = 1500;
  sim.ride.steer(0, 1);
  await flush();
  assert.equal(sim.state.driving, false);
  assert.equal(sim.names().at(-1), "device.getState");
  assert.equal(sim.sent.filter(frame => frame.name === "control.drive").length, count + 1);
});

test("head-touch stop and lease events cancel queued drive and require fresh input", async t => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const sim = simulation();
  t.after(sim.disconnect);
  await sim.connect();
  await sim.ride.confirmControl("app");
  for (const reason of ["stop", "leaseExpired"]) {
    sim.ride.steer(0, 1);
    const drive = sim.sent.at(-1)!;
    const reset = sim.state.reset;
    sim.receive({ v: 1, type: "event", name: "control.stopped", data: { reason } });
    await flush();
    assert.equal(drive.current(), false);
    // Only a deliberate stop lets go of the joystick; a late frame keeps the grip.
    assert.equal(sim.state.reset, reason === "stop" ? reset + 1 : reset);
    assert.equal(sim.state.driving, true);
    const count = sim.sent.length;
    t.mock.timers.tick(100);
    await flush();
    assert.equal(sim.sent.length, count);
  }
});

test("feedback requires ownership, activity and capability; payload bounds stay on the shared validator", async t => {
  const sim = simulation();
  t.after(sim.disconnect);
  await sim.connect();
  await assert.rejects(sim.ride.feedback("feedback.setLedColor", { r: 1, g: 2, b: 3 }));
  await sim.ride.confirmControl("app");
  await sim.ride.feedback("feedback.honk", {});
  for (const durationMs of [50, 1000]) await sim.ride.feedback("feedback.honk", { durationMs });
  await sim.ride.feedback("feedback.setLedColor", { r: 0, g: 255, b: 128 });
  for (const durationMs of [49, 1001, 50.5]) assert.throws(() => encode("feedback.honk", { durationMs }, "h"));
  for (const r of [-1, 256, 1.5]) assert.throws(() => encode("feedback.setLedColor", { r, g: 0, b: 0 }, "l"));
  sim.receive({ v: 1, type: "event", name: "device.stateChanged", data: { activity: "idle" } });
  const count = sim.sent.length;
  await assert.rejects(sim.ride.feedback("feedback.honk", {}));
  assert.equal(sim.sent.length, count);
  await sim.ride.confirmControl("app");
  sim.receive({ v: 1, type: "event", name: "control.ownerChanged", data: { owner: "remote", reason: "released" } });
  await assert.rejects(sim.ride.feedback("feedback.setLedColor", { r: 0, g: 0, b: 0 }));
  const limited = simulation();
  t.after(limited.disconnect);
  const hello = limited.replies.get("device.hello") as { capabilities: string[] };
  limited.replies.set("device.hello", { ...hello, capabilities: hello.capabilities.filter(cap => !cap.startsWith("feedback.")) });
  await limited.connect();
  await limited.ride.confirmControl("app");
  await assert.rejects(limited.ride.feedback("feedback.honk", {}));
  await assert.rejects(limited.ride.feedback("feedback.setLedColor", { r: 0, g: 0, b: 0 }));
});

test("LED samples coalesce; stop cancels pending color and stale feedback failure cannot revoke fresh input", async t => {
  const sim = simulation();
  t.after(sim.disconnect);
  await sim.connect();
  await sim.ride.confirmControl("app");
  sim.replies.delete("feedback.setLedColor");
  const first = sim.ride.feedback("feedback.setLedColor", { r: 1, g: 0, b: 0 });
  const request = sim.sent.at(-1)! as typeof sim.sent[number] & { id: string };
  await sim.ride.feedback("feedback.setLedColor", { r: 2, g: 0, b: 0 });
  await sim.ride.feedback("feedback.setLedColor", { r: 3, g: 0, b: 0 });
  assert.equal(sim.names().filter(name => name === "feedback.setLedColor").length, 1);
  sim.receive({ v: 1, type: "res", id: request.id, ok: true, data: {} });
  await flush();
  const latest = sim.sent.at(-1)! as typeof sim.sent[number] & { id: string };
  assert.equal(latest.data.r, 3);
  await sim.ride.feedback("feedback.setLedColor", { r: 4, g: 0, b: 0 });
  await sim.ride.stop();
  sim.ride.steer(1, 0);
  const fresh = sim.sent.at(-1)!;
  sim.receive({ v: 1, type: "res", id: latest.id, ok: false, error: { code: "CONTROL_DENIED", retryable: false } });
  await assert.rejects(first, /CONTROL_DENIED/);
  assert.equal(sim.state.driving, true);
  assert.equal(fresh.current(), true);
  assert.equal(sim.names().filter(name => name === "feedback.setLedColor").length, 2);
});

test("lost honk reply is not retried and cannot resume motion", async t => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const sim = simulation();
  t.after(sim.disconnect);
  await sim.connect();
  await sim.ride.confirmControl("app");
  sim.replies.delete("feedback.honk");
  const honk = assert.rejects(sim.ride.feedback("feedback.honk", {}), /timed out/);
  await sim.ride.feedback("feedback.honk", {}); // Duplicate press while awaiting reply.
  sim.ride.steer(0, 1);
  const drive = sim.sent.at(-1)!;
  t.mock.timers.tick(4000);
  await honk;
  assert.equal(sim.names().filter(name => name === "feedback.honk").length, 1);
  assert.equal(drive.current(), false);
  assert.equal(sim.state.driving, false);
  assert.equal(sim.names().at(-1), "device.getState");
});

test("a stalled drive write expires at the lease without sending another direction", async t => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  let now = 0;
  t.mock.method(performance, "now", () => now);
  const held = Promise.withResolvers<void>();
  const sim = simulation(true, () => held.promise);
  t.after(sim.disconnect);
  await sim.connect();
  await sim.ride.confirmControl("app");
  sim.ride.steer(0, 1);
  const drive = sim.sent.at(-1)!;
  now = 300;
  t.mock.timers.tick(75);
  await flush();
  assert.equal(sim.names().at(-1), "control.stop");
  assert.equal(drive.current(), false);
  held.resolve();
  await flush();
  assert.equal(sim.names().filter(name => name === "control.drive").length, 1);
  sim.ride.steer(1, 0);
  assert.equal(sim.sent.at(-1)?.data.y, 0);
});

test("a drive frame dropped for being late stops the robot but keeps control and the grip", async t => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  let now = 0;
  t.mock.method(performance, "now", () => now);
  for (const centred of [false, true]) {
    const held = Promise.withResolvers<void>();
    let drives = 0;
    const sim = simulation(true, () => ++drives === (centred ? 2 : 1) ? held.promise : undefined);
    t.after(sim.disconnect);
    await sim.connect();
    await sim.ride.confirmControl("app");
    const reset = sim.state.reset;
    sim.ride.steer(0, 1);
    await flush();
    if (centred) sim.ride.steer(0, 0);
    now += 300;
    held.reject(new Error("Cancelled obsolete BLE write."));
    await flush();
    assert.equal(sim.names().at(-1), "control.stop");
    assert.equal(sim.state.driving, true);
    assert.equal(sim.state.error, null);
    assert.equal(sim.state.reset, reset);
    const count = sim.sent.length;
    t.mock.timers.tick(100);
    await flush();
    assert.equal(sim.sent.length, count); // no automatic resume
    sim.ride.steer(1, 0);
    assert.equal(sim.sent.at(-1)?.data.x, 1000);
    sim.ride.releaseSteering();
    assert.equal(sim.names().at(-1), "control.stop");
    assert.equal(sim.state.reset, reset + 1);
  }
});

test("a drive write that fails at once still ends app control", async t => {
  const sim = simulation(true, () => Promise.reject(new Error("BLE write failed.")));
  t.after(sim.disconnect);
  await sim.connect();
  await sim.ride.confirmControl("app");
  sim.ride.steer(0, 1);
  await flush();
  assert.equal(sim.state.driving, false);
});

test("the remote coming and going never disturbs a held app joystick", async t => {
  const sim = simulation();
  t.after(sim.disconnect);
  await sim.connect();
  await sim.ride.confirmControl("app");
  const reset = sim.state.reset;
  sim.ride.steer(0, 1);
  const drive = sim.sent.at(-1)!;
  const status = valid.find(item => item.note === "status telemetry")!.frame as { data: Record<string, unknown> };
  for (const [i, remoteConnected] of [true, false, true].entries()) {
    sim.receive({ ...status, data: { ...status.data, seq: 900 + i, uptimeMs: 900000 + i, remoteConnected,
      remoteBatteryPct: null, remoteBatteryAgeMs: null } });
    assert.equal(sim.state.remoteConnected, remoteConnected);
  }
  assert.equal(sim.state.driving, true);
  assert.equal(sim.state.reset, reset);
  assert.equal(drive.current(), true);
});

test("stop remains universal with sync and sensor requests pending and status traffic arriving", async t => {
  const sim = simulation(false);
  t.after(sim.disconnect);
  await sim.connect();
  sim.replies.delete("sync.begin");
  sim.replies.delete("telemetry.subscribe");
  const sync = assert.rejects(sim.product.request("sync.begin", { generation: null, cursors: [] }));
  sim.ride.openPage();
  const count = sim.sent.length;
  await sim.ride.stop();
  assert.equal(sim.sent.length, count + 1);
  assert.equal(sim.sent.at(-1)?.name, "control.stop");
  assert.equal(sim.sent.at(-1)?.urgent, true);
  assert.deepEqual(sim.sent.at(-1)?.data, {});
  sim.receive(valid.find(item => item.note === "status telemetry")!.frame);
  sim.receive(sensorFrame());
  assert.equal(sim.state.robotBatteryPct, 76);
  assert.equal(sim.state.driving, false);
  assert.equal(sim.product.hasPending("sync.begin"), true);
  assert.equal(sim.product.hasPending("telemetry.subscribe"), true);
  assert.ok(!sim.names().includes("control.acquire"));
  sim.disconnect();
  await sync;
});

test("sensors follow page entry, pending, grant, stop, loss, reacquisition and page exit", async t => {
  const sim = simulation();
  t.after(sim.disconnect);
  await sim.connect();
  assert.deepEqual(sensorRequests(sim), []);
  sim.replies.set("telemetry.subscribe", { granted: [], pending: ["sensors"] });
  sim.ride.openPage();
  sim.ride.openPage();
  await flush();
  assert.equal(sensorRequests(sim).length, 1);
  assert.deepEqual(sensorRequests(sim)[0].data, { groups: ["sensors"] });
  assert.equal(sim.state.sensorSubscription, "pending");
  sim.receive(sensorFrame());
  assert.equal(Boolean(sim.state.sensors), false);
  await sim.ride.confirmControl("app");
  assert.equal(sim.state.sensorSubscription, "granted");
  sim.receive(sensorFrame());
  assert.equal(sim.state.sensors?.touchActive, true);
  assert.equal(sim.state.sensors?.obstacleFrontLeft, true);
  assert.equal(sim.state.sensors?.obstacleFrontRight, false);
  await sim.ride.stop();
  sim.receive(sensorFrame(2));
  assert.equal(sim.state.sensors?.seq, 2); // Universal stop retains control.
  sim.receive({ v: 1, type: "event", name: "control.ownerChanged", data: { owner: "remote", reason: "sessionExpired" } });
  assert.equal(sim.state.sensorSubscription, "pending");
  assert.equal(Boolean(sim.state.sensors), false);
  sim.receive(sensorFrame(3));
  assert.equal(Boolean(sim.state.sensors), false);
  await sim.ride.confirmControl("app");
  sim.receive(sensorFrame(3));
  assert.equal(sim.state.sensors?.seq, 3);
  await sim.ride.confirmControl("remote");
  assert.equal(sim.state.sensorSubscription, "pending");
  assert.equal(Boolean(sim.state.sensors), false);
  sim.ride.closePage();
  sim.ride.closePage();
  await flush();
  assert.equal(sim.state.sensorSubscription, "off");
  assert.deepEqual(sensorRequests(sim).map(frame => frame.name), ["telemetry.subscribe", "telemetry.unsubscribe"]);
  assert.deepEqual(sensorRequests(sim)[1].data, { groups: ["sensors"] });
});

test("page opened before connection and reconnect subscribes only while still open", async t => {
  const sim = simulation();
  t.after(sim.disconnect);
  sim.ride.openPage();
  assert.equal(sim.sent.length, 0);
  await sim.connect();
  await flush();
  assert.equal(sensorRequests(sim).length, 1);
  sim.disconnect();
  sim.ride.closePage();
  assert.equal(sensorRequests(sim).length, 1); // No unsubscribe on a dead connection.
  await sim.reconnect();
  assert.equal(sensorRequests(sim).length, 1);
  sim.ride.openPage();
  await flush();
  sim.disconnect();
  await sim.reconnect();
  await flush();
  assert.equal(sensorRequests(sim).filter(frame => frame.name === "telemetry.subscribe").length, 3);
  assert.equal(Boolean(sim.state.sensors), false);
  assert.equal(sim.state.sensorSubscription, "pending");
  sim.ride.closePage();
  await flush();
});

test("late subscribe acknowledgement cannot revive a closed page; reopening handles a granted group", async t => {
  const sim = simulation();
  t.after(sim.disconnect);
  await sim.connect();
  await sim.ride.confirmControl("app");
  sim.replies.delete("telemetry.subscribe");
  sim.ride.openPage();
  const subscribe = sim.sent.at(-1)! as typeof sim.sent[number] & { id: string };
  sim.ride.closePage();
  sim.receive({ v: 1, type: "res", id: subscribe.id, ok: true, data: { granted: ["sensors"], pending: [] } });
  await flush();
  sim.receive(sensorFrame());
  assert.equal(sim.state.sensorSubscription, "off");
  assert.equal(Boolean(sim.state.sensors), false);
  sim.replies.set("telemetry.subscribe", { granted: ["sensors"], pending: [] });
  sim.ride.openPage();
  await flush();
  assert.equal(sim.state.sensorSubscription, "granted");
  sim.receive(sensorFrame());
  assert.equal(sim.state.sensors?.distanceMm, 420);
  sim.ride.closePage();
  sim.receive(sensorFrame(2));
  assert.equal(Boolean(sim.state.sensors), false);
});

test("sensor validity, nulls, age boundary and silence never expose invalid zeros or stale booleans", async t => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const sim = simulation();
  t.after(sim.disconnect);
  await sim.connect();
  sim.ride.openPage();
  await flush();
  await sim.ride.confirmControl("app");
  sim.receive(sensorFrame(1, { distanceMm: 0, distanceValid: false, headingDeg: 0, headingValid: false, motionValid: false }));
  assert.equal(sim.state.sensors?.distanceMm, null);
  assert.equal(sim.state.sensors?.headingDeg, null);
  assert.equal(sim.state.sensors?.suddenMotion, false);
  assert.equal(sim.state.sensors?.motionValid, false);
  assert.equal(sim.state.sensors?.touchActive, true); // Independent of magnetometer/motion/echo.
  assert.equal(sim.state.sensors?.obstacleFrontLeft, true);
  sim.receive(sensorFrame(2, { distanceMm: null, headingDeg: null }));
  assert.equal(sim.state.sensors?.distanceMm, null);
  assert.equal(sim.state.sensors?.headingDeg, null);
  sim.receive(sensorFrame(3, { distanceMm: 0, headingDeg: 0, touchActive: false, suddenMotion: false, sampleAgeMs: 599 }));
  assert.equal(sim.state.sensors?.distanceMm, 0); // Real, valid zeros remain meaningful.
  assert.equal(sim.state.sensors?.headingDeg, 0);
  assert.equal(sim.state.sensors?.touchActive, false);
  assert.equal(sim.state.stale, false);
  t.mock.timers.tick(1);
  assert.equal(Boolean(sim.state.sensors), false);
  assert.equal(sim.state.stale, true);
  sim.receive(sensorFrame(4, { sampleAgeMs: 600 }));
  assert.equal(Boolean(sim.state.sensors), false);
  sim.receive(sensorFrame(5, { sampleAgeMs: 10000 }));
  assert.equal(Boolean(sim.state.sensors), false);
  sim.receive(sensorFrame(6));
  assert.equal(sim.state.stale, false);
  sim.receive(sensorFrame(5));
  assert.equal(sim.state.sensors?.seq, 6);
  t.mock.timers.tick(600);
  assert.equal(Boolean(sim.state.sensors), false);
  assert.equal(sim.state.stale, true);
});

test("sensor group remains independent before and after the P3 automatic status gate", async t => {
  const sim = simulation();
  t.after(sim.disconnect);
  const hello = sim.replies.get("device.hello") as { capabilities: string[] };
  sim.replies.set("device.hello", { ...hello, capabilities: [...hello.capabilities, "sync.progress"] });
  await sim.connect();
  assert.ok(!sim.names().includes("telemetry.subscribe"));
  sim.ride.openPage();
  await flush();
  assert.equal(sim.state.sensorSubscription, "pending");
  await sim.ride.confirmControl("app");
  sim.receive(sensorFrame());
  assert.equal(sim.state.sensors?.seq, 1); // No sync.finish or status needed.
  sim.receive(valid.find(item => item.note === "status telemetry")!.frame);
  assert.equal(sim.state.robotBatteryPct, 76);
  sim.ride.closePage();
  await flush();
  const status = valid.find(item => item.note === "status telemetry")!.frame;
  sim.receive({ ...status, data: { ...status.data, seq: 1001, uptimeMs: 999999, robotBatteryPct: 75 } });
  assert.equal(sim.state.robotBatteryPct, 75);
  assert.equal(Boolean(sim.state.sensors), false);
  assert.ok(sim.sent.filter(frame => frame.name.startsWith("telemetry.")).every(frame =>
    JSON.stringify(frame.data.groups) === JSON.stringify(["sensors"])));
  assert.ok(!sim.names().includes("sync.finish"));
});

test("sensor subscription failure does not revoke control or authorize sensor delivery", async t => {
  const sim = simulation();
  t.after(sim.disconnect);
  await sim.connect();
  await sim.ride.confirmControl("app");
  sim.errors.set("telemetry.subscribe", "INVALID_STATE");
  sim.ride.openPage();
  await flush();
  assert.equal(sim.state.sensorSubscription, "off");
  assert.equal(sim.state.driving, true);
  assert.match(sim.state.error!, /Sensor subscription/);
  sim.receive(sensorFrame());
  assert.equal(Boolean(sim.state.sensors), false);
  sim.ride.closePage();
  await flush();
  assert.equal(sim.names().at(-1), "telemetry.unsubscribe");
  assert.ok(!sim.names().includes("control.release"));
});

test("late unsubscribe failure from the old page cannot overwrite the reopened sensor state", async t => {
  const sim = simulation();
  t.after(sim.disconnect);
  await sim.connect();
  sim.ride.openPage();
  await flush();
  sim.replies.delete("telemetry.unsubscribe");
  sim.ride.closePage();
  const unsubscribe = sim.sent.at(-1)! as typeof sim.sent[number] & { id: string };
  sim.ride.openPage();
  await flush();
  sim.receive({ v: 1, type: "res", id: unsubscribe.id, ok: false, error: { code: "INVALID_STATE", retryable: false } });
  await flush();
  assert.equal(sim.state.error, null);
  assert.equal(sim.state.sensorSubscription, "pending");
});

test("first touch after an idle spell drives instead of being turned into a stop", async t => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  let clock = 1000;
  t.mock.method(performance, "now", () => clock);
  const sim = simulation();
  t.after(sim.disconnect);
  await sim.connect();
  await sim.ride.confirmControl("app");
  const reset = sim.state.reset;
  const count = sim.sent.length;
  clock += 2000;
  await flush();
  sim.ride.steer(0, 1);
  await flush();
  assert.equal(sim.state.reset, reset);
  assert.equal(sim.sent.length, count + 1);
  assert.equal(sim.sent.at(-1)!.name, "control.drive");
});

test("a drive write that never settles stops the held input, then fresh movement drives again", async t => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  let clock = 1000;
  t.mock.method(performance, "now", () => clock);
  const sim = simulation();
  t.after(sim.disconnect);
  await sim.connect();
  await sim.ride.confirmControl("app");
  const { channel } = sim.ride as unknown as { channel: { sendStream: (...args: unknown[]) => Promise<void> } };
  const send = channel.sendStream.bind(channel);
  let calls = 0;
  let settleLate = () => {};
  t.mock.method(channel, "sendStream", (...args: unknown[]) =>
    ++calls === 1 ? new Promise<void>(resolve => { settleLate = resolve; }) : send(...args));
  const count = sim.sent.length;
  sim.ride.steer(0, 1);
  await flush();
  for (let elapsed = 0; elapsed < 400; elapsed += 50) {
    clock += 50;
    t.mock.timers.tick(50);
    await flush();
  }
  assert.ok(sim.sent.slice(count).some(frame => frame.name === "control.stop"));
  assert.equal(sim.sent.slice(count).some(frame => frame.name === "control.drive"), false);
  sim.ride.steer(0, 0.9);
  await flush();
  assert.equal(sim.sent.at(-1)!.name, "control.drive");
  assert.equal(sim.state.driving, true);
  settleLate();
  await flush();
  assert.equal(sim.state.driving, true);
});
