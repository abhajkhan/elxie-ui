// Adventure 3 IF/THEN rules as the child sees them. Pure and wire-agnostic: the robot message
// format is agreed separately, so nothing here knows about BLE. The robot owns stars; this module
// only describes, validates and (for practice mode) tallies rules.

export type RuleMissionId = "3.3" | "3.4" | "3.5";
export type TriggerKind = "front" | "touch";
export type ActionKind = "stop" | "beep" | "face" | "spin";
export type FaceKind = "happy" | "surprised" | "sleepy";

export type RuleTrigger = { kind: "front"; maxCm: number } | { kind: "touch" };
export type RuleAction = { kind: "stop" } | { kind: "beep" } | { kind: "spin" } | { kind: "face"; face: FaceKind };
export type Rule = { trigger: RuleTrigger; action: RuleAction };

export const distanceChoices = [
  { id: "close", cm: 10, label: "Close" },
  { id: "middle", cm: 20, label: "Middle" },
  { id: "far", cm: 30, label: "Far" },
] as const;
export const faceChoices: readonly FaceKind[] = ["happy", "surprised", "sleepy"];
export const BATTERY_MIN_PCT = 10;

export type RuleMissionConfig = {
  triggers: readonly TriggerKind[];
  actions: readonly ActionKind[];
  /** Rule firings that complete the base goal (practice tally only). */
  fires: number;
  /** Optional: guard time in seconds for the bonus. */
  guardSeconds?: number;
  /** Optional: how many different actions the bonus asks for. */
  distinctActions?: number;
};

export const ruleMissions: Record<RuleMissionId, RuleMissionConfig> = {
  "3.3": { triggers: ["front"], actions: ["stop"], fires: 1 },
  "3.4": { triggers: ["front"], actions: ["stop", "beep", "face", "spin"], fires: 1, distinctActions: 3 },
  "3.5": { triggers: ["front", "touch"], actions: ["stop", "beep", "face", "spin"], fires: 3, guardSeconds: 60 },
};

export function isRuleMission(id: string): id is RuleMissionId {
  return Object.prototype.hasOwnProperty.call(ruleMissions, id);
}

export function defaultRule(id: RuleMissionId): Rule {
  return { trigger: { kind: "front", maxCm: 20 }, action: id === "3.4" ? { kind: "beep" } : { kind: "stop" } };
}

export function describeTrigger(trigger: RuleTrigger) {
  if (trigger.kind === "touch") return "my head is touched";
  const near = distanceChoices.find(choice => choice.cm === trigger.maxCm);
  return near ? `something is ${near.label.toLowerCase()} in front of me` : `something is within ${trigger.maxCm} cm in front of me`;
}

export function describeAction(action: RuleAction) {
  switch (action.kind) {
    case "stop": return "stop";
    case "beep": return "beep";
    case "spin": return "spin around";
    case "face": return `show a ${action.face} face`;
  }
}

export function describeRule(rule: Rule) {
  return `If ${describeTrigger(rule.trigger)}, then I will ${describeAction(rule.action)}.`;
}

/** Returns a child-friendly problem, or null when the rule is allowed for this mission. */
export function validateRule(id: RuleMissionId, rule: Rule): string | null {
  const config = ruleMissions[id];
  if (!config.triggers.includes(rule.trigger.kind)) return "This mission needs a different IF block.";
  if (!config.actions.includes(rule.action.kind)) return "This mission needs a different THEN block.";
  const { trigger } = rule;
  if (trigger.kind === "front" && !distanceChoices.some(choice => choice.cm === trigger.maxCm)) {
    return "Pick Close, Middle or Far.";
  }
  if (rule.action.kind === "face" && !faceChoices.includes(rule.action.face)) return "Pick a face.";
  return null;
}

export type SendReadiness = { ok: true } | { ok: false; reason: string };

/** Mirrors the plan's send guards; the caller supplies facts, never BLE objects. */
export function sendReadiness(facts: { connected: boolean; batteryPct: number | null; cardMatches: boolean }): SendReadiness {
  if (!facts.connected) return { ok: false, reason: "Connect ELXIE to send your rule." };
  if (!facts.cardMatches) return { ok: false, reason: "Insert your profile card so ELXIE knows it's you." };
  if (facts.batteryPct !== null && facts.batteryPct <= BATTERY_MIN_PCT) {
    return { ok: false, reason: "ELXIE is tired. Charge it first." };
  }
  return { ok: true };
}

export type PracticeSummary = { fires: number; distinctActions: number; baseDone: boolean; guardDone: boolean; actionsDone: boolean };

/** Practice-only tally. Real stars come from ELXIE's own check, never from this. */
export function summarizePractice(id: RuleMissionId, fired: readonly Rule[], guardSecondsHeld = 0): PracticeSummary {
  const config = ruleMissions[id];
  const distinct = new Set(fired.map(rule => rule.action.kind === "face" ? `face:${rule.action.face}` : rule.action.kind)).size;
  const nonStopOk = id !== "3.4" || fired.some(rule => rule.action.kind !== "stop");
  return {
    fires: fired.length,
    distinctActions: distinct,
    baseDone: fired.length >= config.fires && nonStopOk,
    actionsDone: config.distinctActions !== undefined && distinct >= config.distinctActions,
    guardDone: config.guardSeconds !== undefined && guardSecondsHeld >= config.guardSeconds,
  };
}

/** Practice stage: where the pretend hand can be. Beyond the largest rule distance means "away". */
export const HAND_AWAY_CM = 40;
export const handPositions = [...distanceChoices.map(choice => choice.cm), HAND_AWAY_CM] as const;

export type Stimulus = { kind: "hand"; cm: number } | { kind: "touch" };

/** Would this rule fire for this stimulus? Edge detection (entering range) is the caller's job. */
export function fires(rule: Rule, stimulus: Stimulus) {
  if (rule.trigger.kind === "front") return stimulus.kind === "hand" && stimulus.cm <= rule.trigger.maxCm;
  return stimulus.kind === "touch";
}

/** The word shown above ELXIE when a rule's action happens. */
export function reactionLabel(action: RuleAction) {
  switch (action.kind) {
    case "stop": return "Stop!";
    case "beep": return "Beep beep!";
    case "spin": return "Wheee!";
    case "face": return action.face === "happy" ? "Yay!" : action.face === "surprised" ? "Oh!" : "Zzz…";
  }
}
