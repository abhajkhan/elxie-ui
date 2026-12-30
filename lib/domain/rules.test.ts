import assert from "node:assert/strict";
import test from "node:test";
import contract from "@elxie/product-contract/messages.json";
import { isRuleMission, missionCommands, reactionLabel, ruleFires, ruleTrigger } from "./rules";

test("only 3.3 to 3.5 are rule missions", () => {
  for (const id of ["3.3", "3.4", "3.5"]) assert.equal(isRuleMission(id), true);
  for (const id of ["3.1", "3.2", "2.6", "toString", "__proto__"]) assert.equal(isRuleMission(id), false);
});

test("every command is one ELXIE knows, and every one it knows is offered", () => {
  const known: string[] = contract.enums.ruleAction;
  assert.deepEqual([...new Set(Object.values(missionCommands).flat())].sort(), [...known].sort());
  assert.ok(!missionCommands["3.3"].includes("go"), "GO belongs to the clear road of 3.4");
  assert.deepEqual(missionCommands["3.5"], ["stop", "beep", "face", "spin"]);
  for (const command of missionCommands["3.4"]) assert.ok(reactionLabel[command]);
});

test("only GO answers a clear road", () => {
  assert.equal(ruleTrigger("stop"), "something is in front");
  assert.equal(ruleTrigger("go"), "the road is clear");
});

test("a practice rule fires when the hand comes within 20 cm, once", () => {
  assert.equal(ruleFires("stop", 40, 20), true);
  assert.equal(ruleFires("stop", 40, 30), false);
  assert.equal(ruleFires("stop", 20, 10), false);
  assert.equal(ruleFires("stop", 20, 40), false);
});

test("a practice GO fires when the road clears", () => {
  assert.equal(ruleFires("go", 20, 40), true);
  assert.equal(ruleFires("go", 40, 20), false);
  assert.equal(ruleFires("go", 40, 30), false);
});
