import assert from "node:assert/strict";
import test from "node:test";
import { parseChild, parseRobotId } from "./family";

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
