import test from "node:test";
import assert from "node:assert/strict";
import { activeChild, cardIds, profileFor, syncProfiles } from "./RobotLink";
import { SimRobot } from "./sim/SimRobot";
import { SimRobotLink } from "./sim/SimRobotLink";
import type { Child } from "../domain/family";

const children: Child[] = [
  { childId: "one", card: "A", name: "First", robotRegistration: "pending" },
  { childId: "two", card: "B", name: "Second", robotRegistration: "pending" },
];

function memory() {
  const data = new Map<string, string>();
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => { data.set(key, value); },
  };
}

test("adding a second child registers the card without changing players", async () => {
  const link = new SimRobotLink(new SimRobot(memory(), "parent"));
  assert.equal((await link.listProfiles()).activeCardId, null);
  const first = await syncProfiles(link, children.slice(0, 1));
  assert.equal(first.activeCardId, cardIds.A);
  assert.throws(() => link.insert(cardIds.B));
  const both = await syncProfiles(link, children);
  assert.equal(both.activeCardId, cardIds.A);
  assert.deepEqual(both.profiles, [profileFor("A"), profileFor("B")]);
  assert.deepEqual(await syncProfiles(link, children), both);
});

test("card events survive restart and sign-in and stay isolated by parent", async () => {
  const storage = memory();
  const link = new SimRobotLink(new SimRobot(storage, "p"));
  await syncProfiles(link, children);
  let events = 0;
  const unsubscribe = link.onProfileChange(() => events++);
  link.insert(cardIds.B);
  assert.equal((await link.listProfiles()).activeCardSource, "inserted");
  link.restart();
  assert.equal(events, 2);
  unsubscribe();
  link.restart();
  assert.equal(events, 2);
  const next = new SimRobotLink(new SimRobot(storage, "p"));
  const restored = await syncProfiles(next, children);
  assert.equal(restored.activeCardSource, "restored");
  assert.equal(activeChild(children, restored.activeCardId), children[1]);
  const other = new SimRobotLink(new SimRobot(storage, "q"));
  assert.equal((await syncProfiles(other, children)).activeCardId, cardIds.A);
  assert.equal(activeChild(children.slice(0, 1), restored.activeCardId), undefined);
  assert.equal(activeChild(children, null), undefined);
});

test("invalid slots, conflicting assignments and rejected registrations cannot confirm a card", async () => {
  const link = new SimRobotLink(new SimRobot(memory(), "parent"));
  assert.equal((await link.registerProfile({ cardId: cardIds.A, slot: 2 })).accepted, false);
  link.registerProfile = async profile => ({ ...profile, accepted: false });
  await assert.rejects(syncProfiles(link, children), /register/);
  link.listProfiles = async () => ({ profiles: [{ cardId: "unknown", slot: 1 }], activeCardSource: "default", activeCardId: null });
  await assert.rejects(syncProfiles(link, children), /different card/);
});

test("Turtle can be registered first and stays active when Owl is added", async () => {
  const link = new SimRobotLink(new SimRobot(memory(), "parent"));
  await syncProfiles(link, [children[1]]);
  await syncProfiles(link, [children[1], children[0]]);
  link.restart();
  assert.equal((await link.listProfiles()).activeCardId, cardIds.B);
  link.insert(cardIds.A);
  link.restart();
  assert.equal((await link.listProfiles()).activeCardId, cardIds.A);
});
