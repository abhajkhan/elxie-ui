// Missions 3.3-3.5 as ELXIE reports them (contract 0.6.0, product/MISSION_RULES.md). ELXIE runs the
// game and owns the stars; the app shows this state and sends the child's buttons.

import type { MissionCommand, RuleMissionId } from "./rules";

export type MissionPhase = "inviting" | "picking" | "running" | "waiting" | "result" | "asking" | "saving" | "done" | "ended";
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

/** The app may take the game over from the remote: only while ELXIE stands still. */
export function canRejoin(mission: MissionState, selectionKind: string) {
  return mission.player === "remote" && (mission.phase === "picking" || mission.phase === "waiting") && selectionKind === "matched";
}

/** The child left the game's page while ELXIE still waits for this app. */
export function leftBehind(mission: MissionState | null, pathname: string) {
  return mission !== null && mission.player === "app" && !missionOver(mission) && mission.phase !== "saving"
    && pathname.replace(/\/+$/, "") !== rulePagePath(mission.missionId);
}

export const sceneArt: Record<NonNullable<MissionState["scene"]>, { emoji: string; title: string; act: string }> = {
  monster: { emoji: "👹", title: "A monster!", act: "Be the monster! Come in front of me." },
  rock: { emoji: "🪨", title: "Rock ahead", act: "Be the rock! Put something in front of me." },
  friend: { emoji: "👋", title: "A friend!", act: "Be the friend! Come and say hello in front of me." },
  cat: { emoji: "🐱", title: "Sleepy cat", act: "Be the sleepy cat! Lie something down in front of me." },
  clearRoad: { emoji: "🛣️", title: "Clear road", act: "Keep the way empty while I roll." },
};

const waits: Record<NonNullable<MissionState["wait"]>, Message> = {
  tooClose: { title: "Too close!", detail: "I stopped to be safe. Move back a little, then press Go on." },
  nobodyThere: { title: "Anybody there?", detail: "I didn’t see anything. Make room in front, then press Go on." },
  lifted: { title: "Put me down!", detail: "Put me on the floor, then press Go on." },
  stopped: { title: "Stopped", detail: "Ready again? Press Go on." },
  appLost: { title: "I lost the app", detail: "I stopped to be safe." },
};

export type Message = { title: string; detail: string };

function picking({ missionId, scene, note, stars, anotherIdea }: MissionState): Message {
  if (note === "ruleRefused") {
    return missionId === "3.4" ? { title: "Same idea!", detail: "You used that one already. Try a different THEN." }
      : { title: "Not here", detail: "Pick another THEN." };
  }
  if (scene) return { title: sceneArt[scene].title, detail: anotherIdea ? "Can you find another good idea?" : "What should I do?" };
  if (missionId === "3.5") return { title: "Guard my treasure!", detail: stars ? "Try a different THEN for a new guard." : "Put a toy behind me. What do I do when someone comes?" };
  return { title: "Teach me a rule!", detail: stars ? "Send STOP again and make it work once more." : "Pick STOP to win stars." };
}

function running({ missionId, scene, note, rule }: MissionState): Message {
  if (note === "starEarned") return { title: "You won a star! ⭐", detail: missionId === "3.5" ? "Keep guarding, or change the rule." : "Keep going!" };
  if (note === "starLater") return { title: "Good idea!", detail: "Your second star comes with the first one." };
  if (note === "blocked") return { title: "I couldn’t finish that", detail: "Something was in the way. Give me more room and try again." };
  if (scene === "clearRoad") return note === "keepClear" ? { title: "Something is in my way!", detail: "Take it away and I roll again." } : { title: "Clear road", detail: sceneArt.clearRoad.act };
  if (scene) return { title: sceneArt[scene].title, detail: sceneArt[scene].act };
  if (missionId === "3.5") return note === "worked" ? { title: "Caught you!", detail: "Move right back, then sneak up again." }
    : { title: "I’m on guard", detail: "Sneak up in front of me!" };
  if (note === "worked") return { title: "It worked!", detail: "Take your hand away and I roll on." };
  if (note === "justForFun") return { title: "Just for fun!", detail: "Only STOP wins stars here." };
  return { title: "Here I go!", detail: rule === "stop" ? "Put your hand in front of me." : "Put your hand in front and watch me." };
}

/** What ELXIE says on the play page, for every state. */
export function missionMessage(mission: MissionState): Message {
  switch (mission.phase) {
    case "inviting": return { title: "Hello!", detail: "I’m getting ready." };
    case "picking": return picking(mission);
    case "running": return running(mission);
    case "waiting": return waits[mission.wait ?? "stopped"];
    case "result": return mission.note === "sceneWrong"
      ? { title: "Not quite!", detail: "Good try. Try another THEN." }
      : { title: "Solved!", detail: `${mission.count} ${mission.count === 1 ? "scene" : "scenes"} done.` };
    case "asking": return mission.missionId === "3.4"
      ? { title: "Another idea?", detail: "Can you solve this scene in a different way?" }
      : { title: "A different thing?", detail: "Did you use something different this time?" };
    case "saving": return { title: "Saving your stars…", detail: "Keep ELXIE switched on." };
    case "done": return { title: "Well done!", detail: `You have ${mission.stars} of 3 stars in this mission.` };
    case "ended": return mission.note === "saveFailed"
      ? { title: "Oops, I couldn’t save", detail: "Please try the mission again." }
      : { title: "Mission over", detail: "Start it again on ELXIE when you like." };
  }
}

export function countLabel({ missionId, count, goal }: MissionState) {
  if (missionId === "3.3") return `Stopped ${count}`;
  return `${missionId === "3.4" ? "Scenes" : "Caught"} ${Math.min(count, goal)}/${goal}`;
}

export function clockText(ms: number) {
  const seconds = Math.floor(ms / 1000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}
