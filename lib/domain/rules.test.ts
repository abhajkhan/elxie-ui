import assert from "node:assert/strict";
import test from "node:test";
import { defaultRule, describeRule, isRuleMission, sendReadiness, fires, reactionLabel, summarizePractice, validateRule, type Rule } from "./rules";

test("only 3.3 to 3.5 are rule missions", () => {
  for (const id of ["3.3", "3.4", "3.5"]) assert.equal(isRuleMission(id), true);
  for (const id of ["3.1", "3.2", "2.6", "toString", "__proto__"]) assert.equal(isRuleMission(id), false);
});

test("default rules are valid and read as a sentence", () => {
  for (const id of ["3.3", "3.4", "3.5"] as const) assert.equal(validateRule(id, defaultRule(id)), null);
  assert.equal(describeRule(defaultRule("3.3")), "If something is middle in front of me, then I will stop.");
});

test("3.3 only allows the stop rule and 3.5 allows touch", () => {
  const beep: Rule = { trigger: { kind: "front", maxCm: 20 }, action: { kind: "beep" } };
  const touch: Rule = { trigger: { kind: "touch" }, action: { kind: "stop" } };
  assert.ok(validateRule("3.3", beep));
  assert.ok(validateRule("3.3", touch));
  assert.equal(validateRule("3.4", beep), null);
  assert.equal(validateRule("3.5", touch), null);
  assert.ok(validateRule("3.4", { trigger: { kind: "front", maxCm: 99 }, action: { kind: "beep" } }));
});

test("sending needs a connection, the right card and enough battery", () => {
  assert.equal(sendReadiness({ connected: false, batteryPct: 90, cardMatches: true }).ok, false);
  assert.equal(sendReadiness({ connected: true, batteryPct: 90, cardMatches: false }).ok, false);
  assert.equal(sendReadiness({ connected: true, batteryPct: 10, cardMatches: true }).ok, false);
  assert.equal(sendReadiness({ connected: true, batteryPct: 11, cardMatches: true }).ok, true);
  assert.equal(sendReadiness({ connected: true, batteryPct: null, cardMatches: true }).ok, true);
});

test("practice tally follows each mission's goal", () => {
  const stop = defaultRule("3.3");
  assert.equal(summarizePractice("3.3", [stop]).baseDone, true);
  assert.equal(summarizePractice("3.4", [stop]).baseDone, false, "3.4 needs a non-stop action");
  const beep: Rule = { ...stop, action: { kind: "beep" } };
  const spin: Rule = { ...stop, action: { kind: "spin" } };
  assert.equal(summarizePractice("3.4", [beep]).baseDone, true);
  assert.equal(summarizePractice("3.4", [beep, spin, stop]).actionsDone, true);
  assert.equal(summarizePractice("3.5", [stop, stop]).baseDone, false);
  assert.equal(summarizePractice("3.5", [stop, stop, stop], 60).guardDone, true);
  assert.equal(summarizePractice("3.5", [], 59).guardDone, false);
});

test("a front rule fires only when the hand is within its distance", () => {
  const rule = defaultRule("3.3"); // 20 cm
  assert.equal(fires(rule, { kind: "hand", cm: 10 }), true);
  assert.equal(fires(rule, { kind: "hand", cm: 20 }), true);
  assert.equal(fires(rule, { kind: "hand", cm: 30 }), false);
  assert.equal(fires(rule, { kind: "touch" }), false);
});

test("a touch rule fires on a head touch, not on a hand", () => {
  const rule: Rule = { trigger: { kind: "touch" }, action: { kind: "stop" } };
  assert.equal(fires(rule, { kind: "touch" }), true);
  assert.equal(fires(rule, { kind: "hand", cm: 10 }), false);
  assert.equal(reactionLabel({ kind: "face", face: "sleepy" }), "Zzz…");
});
