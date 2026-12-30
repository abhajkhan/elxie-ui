import assert from "node:assert/strict";
import test from "node:test";
import contract from "@elxie/product-contract/messages.json";
import { canRejoin, clockText, countLabel, isInvited, leftBehind, missionLaunch, missionMessage, type MissionState } from "./ruleMission";

const invite: MissionState = {
  attemptId: "41", missionId: "3.4", seq: 1, player: "none", phase: "inviting", rule: null, scene: "cat", anotherIdea: false,
  count: 0, goal: 3, stars: 0, guardMs: null, wait: null, note: "none",
};

test("a mission opened on ELXIE opens its page from anywhere", () => {
  for (const path of ["/", "/adventure", "/adventure/3.4", "/adventure/3.3/rules", "/rc-mode", "/settings", "/playground"]) {
    assert.equal(missionLaunch(invite, "matched", path), "open", path);
  }
});

test("the page itself is not opened again", () => {
  assert.equal(missionLaunch(invite, "matched", "/adventure/3.4/rules"), "none");
  assert.equal(missionLaunch(invite, "matched", "/adventure/3.4/rules/"), "none");
});

test("the Blocks editor and a firmware update ask first", () => {
  assert.equal(missionLaunch(invite, "matched", "/playground/blocks"), "ask");
  assert.equal(missionLaunch(invite, "matched", "/playground/blocks/"), "ask");
  assert.equal(missionLaunch(invite, "matched", "/settings/firmware"), "ask");
});

test("only an open invitation to this account's child counts", () => {
  assert.equal(missionLaunch(null, "matched", "/"), "none");
  for (const kind of ["unknown", "none", "unmatched"]) assert.equal(missionLaunch(invite, kind, "/"), "none");
  assert.equal(isInvited({ ...invite, player: "app" }, "matched"), false);
  assert.equal(isInvited({ ...invite, player: "remote", phase: "picking" }, "matched"), false);
  assert.equal(isInvited({ ...invite, phase: "ended" }, "matched"), false);
});

test("every state ELXIE can send has words", () => {
  const { missionPhase, missionNote, missionWait, missionScene, ruleMission } = contract.enums;
  for (const phase of missionPhase) for (const note of missionNote) for (const wait of [null, ...missionWait]) {
    for (const missionId of ruleMission) for (const scene of missionId === "3.4" ? missionScene : [null]) {
      const { title, detail } = missionMessage({ ...invite, phase, note, wait, missionId, scene, player: "app" } as MissionState);
      assert.ok(title && detail, `${missionId} ${phase} ${note} ${wait}`);
    }
  }
});

test("messages follow the game", () => {
  const say = (change: Partial<MissionState>) => missionMessage({ ...invite, player: "app", ...change }).title;
  assert.equal(say({ phase: "picking" }), "Sleepy cat");
  assert.equal(say({ phase: "picking", note: "ruleRefused" }), "Same idea!");
  assert.equal(say({ phase: "result", note: "sceneWrong" }), "Not quite!");
  assert.equal(say({ phase: "result", note: "starEarned" }), "Solved!");
  assert.equal(say({ phase: "running", scene: "clearRoad", note: "keepClear" }), "Something is in my way!");
  assert.equal(say({ phase: "running", missionId: "3.3", scene: null, note: "justForFun" }), "Just for fun!");
  assert.equal(say({ phase: "waiting", wait: "tooClose" }), "Too close!");
  assert.equal(missionMessage({ ...invite, phase: "done", stars: 1 }).detail, "You have 1 of 3 stars in this mission.");
});

test("the app takes over from the remote only while ELXIE stands still", () => {
  const remote: MissionState = { ...invite, player: "remote", phase: "picking" };
  assert.equal(canRejoin(remote, "matched"), true);
  assert.equal(canRejoin({ ...remote, phase: "waiting" }, "matched"), true);
  assert.equal(canRejoin({ ...remote, phase: "running" }, "matched"), false);
  assert.equal(canRejoin({ ...remote, player: "app" }, "matched"), false);
  assert.equal(canRejoin(remote, "unmatched"), false);
});

test("walking away from a game asks, but not after it", () => {
  const playing: MissionState = { ...invite, player: "app", phase: "running" };
  assert.equal(leftBehind(playing, "/adventure/3.4"), true);
  assert.equal(leftBehind(playing, "/adventure/3.4/rules/"), false);
  assert.equal(leftBehind({ ...playing, player: "remote" }, "/"), false);
  for (const phase of ["saving", "done", "ended"] as const) assert.equal(leftBehind({ ...playing, phase }, "/"), false);
  assert.equal(leftBehind(null, "/"), false);
});

test("counts and the guard clock read well", () => {
  assert.equal(countLabel({ ...invite, count: 4 }), "Scenes 3/3");
  assert.equal(countLabel({ ...invite, missionId: "3.3", goal: 1, count: 2 }), "Stopped 2");
  assert.equal(countLabel({ ...invite, missionId: "3.5", count: 1 }), "Caught 1/3");
  assert.equal(clockText(0), "0:00");
  assert.equal(clockText(61_999), "1:01");
});
