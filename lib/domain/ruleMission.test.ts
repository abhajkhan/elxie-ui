import assert from "node:assert/strict";
import test from "node:test";
import { isInvited, missionLaunch, type MissionState } from "./ruleMission";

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
