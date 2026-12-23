import assert from "node:assert/strict";
import test from "node:test";
import { isOlder, pullFixture, type FixtureSnapshot } from "./snapshot";
import { mockSource, updateMockRobot } from "./source";

function fixture() {
  const values = new Map<string, string>();
  let saved: FixtureSnapshot | undefined;
  return {
    storage: {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => { values.set(key, value); },
    },
    cache: { async save(snapshot: FixtureSnapshot) { saved = snapshot; } },
    saved: () => saved,
  };
}

test("complete pulls persist both profiles and the exact cursor before acknowledging receipt", async () => {
  const { storage, cache, saved } = fixture();
  const source = mockSource(storage, false);
  const acknowledge = source.acknowledgeReceipt;
  source.acknowledgeReceipt = async id => {
    assert.equal(saved()?.revision, "9007199254740993");
    assert.deepEqual(saved()?.profiles.map(p => [p.name, p.stars, p.petScore]),
      [["Maya", 1, 17], ["Arun", 3, 63]]);
    await acknowledge(id);
  };

  const snapshot = await pullFixture(source, cache);
  assert.equal(snapshot.activeProfileId, "mock-maya");
  assert.deepEqual(await pullFixture(mockSource(storage, false), cache), snapshot);
});

test("interruption keeps the last complete snapshot and retry reads only the updated robot result", async () => {
  const { storage, cache, saved } = fixture();
  const original = await pullFixture(mockSource(storage, false), cache);
  updateMockRobot(storage);
  const disconnected = mockSource(storage, true);
  disconnected.acknowledgeReceipt = async () => assert.fail("received a partial snapshot");
  await assert.rejects(pullFixture(disconnected, cache), /disconnect/);
  assert.equal(saved(), original);

  const updated = await pullFixture(mockSource(storage, false), cache);
  assert.equal(updated.revision, "9007199254740994");
  assert.deepEqual(updated.profiles[0], { ...original.profiles[0], stars: 2 });
  assert.deepEqual(updated.profiles[1], original.profiles[1]);
  assert.equal(isOlder(original, updated), true);
  assert.equal(isOlder({ ...original, generation: "2", revision: "0" }, updated), false);
});

test("rejects pages from the wrong transfer and never acknowledges a failed cache write", async () => {
  const { storage, cache, saved } = fixture();
  const mixed = mockSource(storage, false);
  const readPage = mixed.readPage;
  mixed.readPage = async (id, index) => ({ ...await readPage(id, index), generation: "2" });
  await assert.rejects(pullFixture(mixed, cache), /invalid profile page/);
  assert.equal(saved(), undefined);

  const valid = mockSource(storage, false);
  valid.acknowledgeReceipt = async () => assert.fail("acknowledged before a successful save");
  await assert.rejects(pullFixture(valid, {
    async save() { throw new Error("Storage unavailable"); },
  }), /Storage unavailable/);
});
