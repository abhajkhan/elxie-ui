import assert from "node:assert/strict";
import test from "node:test";
import { OCCUPIED_MESSAGE, activeChildPrompt, activeSelectionKind, cardLabel, confirmedProfileIds, displayCard, isTestRobot, parseChild, parseRobotId, resolveActiveChild, type Family } from "./family";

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

test("active selection: null opens Add child, an own confirmed child matches, anything else is occupied; no first-child fallback", () => {
  const link = (cardId: string) => ({ robotId: "real-robot", linkId: "l" + cardId, cardId, name: "x" });
  const family: Family = { children: [
    { childId: "child-a", robotProfileId: "300", name: "A", card: "A", robotRegistration: "confirmed", profileLink: link("12") },
    { childId: "child-b", robotProfileId: "301", name: "B", card: "B", robotRegistration: "pending", profileLink: link("13") },
  ] };
  assert.equal(resolveActiveChild(family, { robotId: "real-robot", activeProfileId: "300" }), family.children[0]);
  assert.equal(activeChildPrompt(family, { robotId: "real-robot", activeProfileId: "300" }), null);
  assert.equal(activeSelectionKind(family, { robotId: "real-robot", activeProfileId: null }), "none");
  assert.match(activeChildPrompt(family, { robotId: "real-robot", activeProfileId: null })!, /Add or link a child/);
  for (const activeProfileId of ["unknown", "101", "301", "child-b"]) {
    assert.equal(resolveActiveChild(family, { robotId: "real-robot", activeProfileId }), null);
    assert.equal(activeChildPrompt(family, { robotId: "real-robot", activeProfileId }), OCCUPIED_MESSAGE);
  }
  assert.equal(OCCUPIED_MESSAGE, "This robot is already occupied with other parent");
  // The link's robot scopes the match; no account pairing is consulted.
  assert.equal(resolveActiveChild(family, { robotId: "other", activeProfileId: "300" }), null);
  assert.equal(activeSelectionKind(family), "unknown");
  assert.deepEqual([...confirmedProfileIds(family, "real-robot")], ["300"]);
  assert.deepEqual([...confirmedProfileIds(family, "other")], []);
});

test("robot card codes are labelled with the stable Owl and Turtle codes", () => {
  assert.equal(cardLabel("12"), "Owl card (12)");
  assert.equal(cardLabel("13"), "Turtle card (13)");
  assert.equal(cardLabel("20"), "Card 20");
});

test("a reserved ID and a legacy child ID never select an unconfirmed child", () => {
  // Legacy service-paired records without a link fall back to family.robotId for scoping.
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

test("a child's picture shows only a card the robot read: an unlinked child is neutral, never a guessed Owl", () => {
  const base = { childId: "c1", name: "Mia", card: "A" as const };
  assert.equal(displayCard({ ...base, robotRegistration: "pending" }), null);
  const link = (cardId: string) => ({ robotId: "r1", linkId: "l1", cardId, name: "Mia" });
  assert.equal(displayCard({ ...base, robotRegistration: "pending", profileLink: link("13") }), "B");
  assert.equal(displayCard({ ...base, robotRegistration: "confirmed", profileLink: link("13") }), "B");
  assert.equal(displayCard({ ...base, robotRegistration: "confirmed", profileLink: link("12") }), "A");
  assert.equal(displayCard({ ...base, robotRegistration: "confirmed", profileLink: link("20") }), null);
  assert.equal(displayCard({ ...base, card: "B", robotRegistration: "confirmed" }), "B"); // legacy link without profileLink
});

test("only a connected robot without profiles is a test robot, and only when enabled", () => {
  const simulated = ["activity.freeRide", "control.app", "mission.rule"];
  assert.equal(isTestRobot(true, true, simulated), true);
  assert.equal(isTestRobot(false, true, simulated), false);
  assert.equal(isTestRobot(true, false, simulated), false);
  assert.equal(isTestRobot(true, true, [...simulated, "profile.active"]), false);
});
