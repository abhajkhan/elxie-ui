// The Adventure 3 rule as the child builds it: IF something is in front THEN <command>. ELXIE runs the
// rule and owns the stars; this module only knows which commands a mission has and what to call them.

export type RuleMissionId = "3.3" | "3.4" | "3.5";
export type MissionCommand = "stop" | "beep" | "face" | "spin" | "back" | "happy" | "go";

/** The same commands, in the same order, as the picker on ELXIE. */
export const missionCommands: Record<RuleMissionId, readonly MissionCommand[]> = {
  "3.3": ["stop", "back", "happy", "beep", "face", "spin"],
  "3.4": ["stop", "back", "happy", "beep", "face", "spin", "go"],
  "3.5": ["stop", "beep", "face", "spin"],
};

export function isRuleMission(id: string): id is RuleMissionId {
  return Object.prototype.hasOwnProperty.call(missionCommands, id);
}

/** The IF of the rule: GO is the answer to a clear road, every other command to something in front. */
export function ruleTrigger(command: MissionCommand) {
  return command === "go" ? "the road is clear" : "something is in front";
}

/** Practice: ELXIE's Bat Ears see a thing this close (20 cm, as on the robot). */
export const SEE_CM = 20;
export const HAND_AWAY_CM = 40;
export const handPositions = [10, 20, 30, HAND_AWAY_CM] as const;

/** A rule fires once, when its IF becomes true: something comes into range, or for GO the road clears. */
export function ruleFires(command: MissionCommand, before: number, now: number) {
  const seen = now <= SEE_CM;
  return seen !== before <= SEE_CM && seen === (command !== "go");
}

/** The word shown above ELXIE when a rule's command happens. */
export const reactionLabel: Record<MissionCommand, string> = {
  stop: "Stop!", back: "Back up!", happy: "😀 Yay!", beep: "Beep beep!", face: "😮 Oh!", spin: "Wheee!", go: "Let’s go!",
};
