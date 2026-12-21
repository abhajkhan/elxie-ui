import assert from "node:assert/strict";
import test from "node:test";
import frames from "@elxie/product-contract/sync-fixture-0.1.0.frames.json";
import { BLE_SERVICE_UUID } from "../../ble/constants";
import { LineReader } from "../../ble/lineReader";
import { BluetoothFixture } from "./bluetoothFixture";
import { pullFixture, type FixtureSnapshot } from "./snapshot";
import { TestFixtureGatt } from "./testGatt";

test("fixture transport follows firmware frames across reconnect, interruption and a robot update", async t => {
  const gatt = new TestFixtureGatt();
  let disconnects = 0;
  t.mock.getter(globalThis, "navigator", () => ({
    bluetooth: { requestDevice: async options => {
      assert.deepEqual(options, { filters: [{ name: gatt.name }], optionalServices: [BLE_SERVICE_UUID] });
      return gatt;
    } },
  } satisfies Pick<Navigator, "bluetooth">));

  async function connect() {
    const client = new BluetoothFixture(() => disconnects++);
    await client.connect();
    return client;
  }

  let snapshot: FixtureSnapshot | undefined;
  const cache = { async save(saved: FixtureSnapshot) {
    assert.equal(gatt.requests.at(-1)?.name, "sync.fixture.page");
    snapshot = saved;
  } };
  const firstConnection = await connect();
  const first = await pullFixture(firstConnection, cache);
  assert.equal(first.activeProfileId, "101");
  assert.equal(first.revision, "9007199254740993");
  assert.deepEqual(first.profiles, [
    { id: "101", name: "Maya", stars: 1, petScore: 17 },
    { id: "202", name: "Arun", stars: 3, petScore: 63 },
  ]);
  assert.deepEqual(gatt.requests.map((request, index) => ({ ...request, id: frames.frames[index].request.id })),
    frames.frames.slice(0, 5).map(frame => ({ ...frame.request,
      ...(frame.request.name === "device.hello" && { data: { ...frame.request.data, protocol: { major: 1, minor: 1 } } }),
    })));
  assert.ok(gatt.writeLengths.every(length => length <= 20));
  firstConnection.disconnect();

  const reconnected = await connect();
  assert.deepEqual(await pullFixture(reconnected, cache), first);
  gatt.disconnectOnPage = 1;
  const requestCount = gatt.requests.length;
  await assert.rejects(pullFixture(reconnected, cache), /disconnected/);
  assert.deepEqual(snapshot, first);
  assert.equal(disconnects, 2);
  assert.deepEqual(gatt.requests.slice(requestCount).map(request => request.name),
    ["sync.fixture.begin", "sync.fixture.page", "sync.fixture.page"]);

  gatt.disconnectOnPage = undefined;
  gatt.updated = true;
  const updatedConnection = await connect();
  const updated = await pullFixture(updatedConnection, cache);
  assert.equal(updated.revision, "9007199254740994");
  assert.deepEqual(updated.profiles, [{ ...first.profiles[0], stars: 2 }, first.profiles[1]]);
  gatt.wrongAckRevision = true;
  await assert.rejects(pullFixture(updatedConnection, cache), /did not confirm/);
  updatedConnection.disconnect();

  gatt.advertiseCapability = false;
  await assert.rejects(connect(), /did not advertise/);
  assert.equal(gatt.requests.at(-1)?.name, "device.hello");
});

test("fixture line framing bounds the byte stream and recovers after an oversized frame", () => {
  const reader = new LineReader(8);
  const lines: string[] = [];
  const bytes = new TextEncoder().encode("abcdefgh\nMāya\n1234567\n");
  for (let index = 0; index < bytes.length; index++) {
    reader.push(new DataView(bytes.buffer, index, 1), line => lines.push(line));
  }
  assert.deepEqual(lines, ["Māya", "1234567"]);
});

test("fixture transfers expire, reset on new hello, enforce page order and recover from USB revocation", async t => {
  const gatt = new TestFixtureGatt();
  t.mock.getter(globalThis, "navigator", () => ({ bluetooth: { requestDevice: async () => gatt } }));
  const client = new BluetoothFixture(() => {});
  t.after(() => client.disconnect());
  await client.connect();
  assert.deepEqual(gatt.requests[0].data.protocol, { major: 1, minor: 1 });
  const first = await client.begin();
  await assert.rejects(client.readPage(first.transferId, 1), /ascending/);
  await assert.rejects(client.acknowledgeReceipt(first.transferId), /complete/);
  await client.readPage(first.transferId, 0);
  const now = Date.now();
  const clock = t.mock.method(Date, "now", () => now + 30_001);
  await assert.rejects(client.readPage(first.transferId, 1), /expired/);
  clock.mock.restore();
  await client.begin();
  await client.connect(); // A new hello invalidates even a same-connection transfer.
  await assert.rejects(client.readPage(first.transferId, 0), /expired/);
  await client.begin();
  gatt.revoked = true;
  await assert.rejects(client.readPage(first.transferId, 0), /INVALID_STATE.*fresh hello/);
  await assert.rejects(client.begin(), /Connect/);
  const fresh = new BluetoothFixture(() => {});
  t.after(() => fresh.disconnect());
  await fresh.connect();
  let saves = 0;
  await pullFixture(fresh, { async save() { saves++; } });
  assert.equal(saves, 1);
});
