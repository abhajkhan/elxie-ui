import assert from "node:assert/strict";
import test from "node:test";
import { activeChildPrompt, authorizedRobotId, parseChild, parseRobotId, resolveActiveChild, type Family } from "./family";

test("only a nickname and a supported card come from the client", () => {
  for (const card of ["A", "B"]) {
    assert.deepEqual(parseChild({
      card, name: "  Meera  ", parentId: "another account", childId: "forged",
      robotRegistration: "confirmed",
    }), { name: "Meera", card });
  }
});

test("rejects invalid names and cards", () => {
  for (const name of ["", "  ", "x".repeat(15), "A\nB", 12, null]) {
    assert.equal(parseChild({ name, card: "A" }), null);
  }
  for (const card of ["C", "a", null, {}, ["A"]]) {
    assert.equal(parseChild({ name: "Meera", card }), null);
  }
  assert.ok(parseChild({ name: "x".repeat(14), card: "B" }));
});

test("device IDs are bounded strings", () => {
  assert.equal(parseRobotId("  ELXIE-01 "), "ELXIE-01");
  for (const id of [" ", "a".repeat(129), null, { $ne: "" }]) assert.equal(parseRobotId(id), null);
});

test("active children require a matching paired robot and confirmed identity; no first-child or fixture alias fallback", () => {
  const family: Family = { robotId: "real-robot", children: [
    { childId: "child-a", robotProfileId: "300", name: "A", card: "A", robotRegistration: "confirmed" },
    { childId: "child-b", name: "B", card: "B", robotRegistration: "pending" },
  ] };
  assert.equal(resolveActiveChild(family, { robotId: "real-robot", activeProfileId: "300" }), family.children[0]);
  for (const activeProfileId of [null, "unknown", "101", "202", "child-b"]) {
    assert.equal(resolveActiveChild(family, { robotId: "real-robot", activeProfileId }), null);
    assert.match(activeChildPrompt(family, { robotId: "real-robot", activeProfileId })!, activeProfileId === null ? /Insert a linked profile card/ : /not linked/);
  }
  assert.equal(resolveActiveChild(family, { robotId: "other", activeProfileId: "300" }), null);
  assert.equal(resolveActiveChild(family), null);
  assert.equal(activeChildPrompt(family, { robotId: "real-robot", activeProfileId: "300" }), null);
});

test("legacy pairing preferences never authorize a robot", () => {
  assert.equal(authorizedRobotId(null, "forged"), null);
  assert.equal(authorizedRobotId({}, "forged"), null);
  assert.equal(authorizedRobotId({ pairedRobotId: "paired" }, "forged"), null);
  assert.equal(authorizedRobotId({ pairedRobotId: "paired" }, "paired"), "paired");
  assert.equal(authorizedRobotId({ pairedRobotId: "paired" }), "paired");
});


test("a reserved ID and a legacy child ID never select an unconfirmed child", () => {
  const family: Family = { robotId: "real", children: [
    { childId: "legacy", name: "A", card: "A", robotRegistration: "confirmed" },
    { childId: "pending", name: "B", card: "B", robotProfileId: "987", robotRegistration: "pending" },
  ] };
  assert.equal(resolveActiveChild(family, { robotId: "real", activeProfileId: "legacy" }), null);
  assert.equal(resolveActiveChild(family, { robotId: "real", activeProfileId: "987" }), null);
  family.children[1].robotRegistration = "confirmed";
  assert.equal(resolveActiveChild(family, { robotId: "real", activeProfileId: "987" }), family.children[1]);
  assert.equal(resolveActiveChild(family, { robotId: "4242001", activeProfileId: "987" }), null);
});
