// Missions 3.3-3.5 as ELXIE reports them (contract 0.6.0, product/MISSION_RULES.md). ELXIE runs the
// game and owns the stars; the app shows this state and sends the child's buttons.

import type { RuleMissionId } from "./rules";

export type MissionPhase = "inviting" | "picking" | "running" | "waiting" | "result" | "asking" | "saving" | "done" | "ended";
export type MissionCommand = "stop" | "beep" | "face" | "spin" | "back" | "happy" | "go";
export type MissionInput = "goOn" | "changeRule" | "yes" | "no" | "leave";
export type MissionState = {
  attemptId: string;
  missionId: RuleMissionId;
  seq: number;
  player: "none" | "app" | "remote";
  phase: MissionPhase;
  rule: MissionCommand | null;
  scene: "monster" | "rock" | "friend" | "cat" | "clearRoad" | null;
  anotherIdea: boolean;
  count: number;
  goal: number;
  stars: number;
  guardMs: number | null;
  wait: "tooClose" | "nobodyThere" | "lifted" | "stopped" | "appLost" | null;
  note: "none" | "ruleAccepted" | "ruleRefused" | "worked" | "justForFun" | "blocked" | "sceneSolved" | "sceneWrong"
    | "keepClear" | "starLater" | "starEarned" | "saveFailed";
};

export function missionOver(state: MissionState) {
  return state.phase === "done" || state.phase === "ended";
}

export function rulePagePath(id: RuleMissionId) {
  return `/adventure/${id}/rules`;
}

/** ELXIE is waiting for this app, and the child who plays belongs to this account. */
export function isInvited(mission: MissionState | null, selectionKind: string): mission is MissionState {
  return mission?.phase === "inviting" && mission.player === "none" && selectionKind === "matched";
}

// Work that a page change would lose: the child decides.
const askFirst = ["/playground/blocks", "/settings/firmware"];

/** What the app does when ELXIE opens a mission: open its page, ask first, or nothing (also: already there). */
export function missionLaunch(mission: MissionState | null, selectionKind: string, pathname: string): "none" | "open" | "ask" {
  if (!isInvited(mission, selectionKind)) return "none";
  const path = pathname.replace(/\/+$/, "") || "/";
  if (path === rulePagePath(mission.missionId)) return "none";
  return askFirst.some(prefix => path === prefix || path.startsWith(prefix + "/")) ? "ask" : "open";
}
