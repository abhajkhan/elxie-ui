// Card is the child's avatar (Owl or Turtle). It is not an account slot: a parent may have any
// number of children up to MAX_CHILDREN. Each robot links at most two; the robot enforces that.
export const cards = { A: "Owl", B: "Turtle" } as const;
export type Card = keyof typeof cards;
export type ProfileLink = { robotId: string; linkId: string; cardId: string; name: string };
export type Child = {
  childId: string;
  name: string;
  card: Card;
  robotProfileId?: string; // Reserved identity; usable only after durable confirmation.
  profileLink?: ProfileLink;
  robotRegistration: "pending" | "confirmed";
};
// robotId: legacy service pairing, informational only. It never gates Connect, linking or sync.
export type Family = { children: Child[]; robotId?: string };
export type ActiveSelection = { robotId: string; activeProfileId: string | null };

export const MAX_CHILDREN = 20;
/** Requested UX message for an unmatched active selection. It does not establish robot ownership. */
export const OCCUPIED_MESSAGE = "This robot is already occupied with other parent";
/** Stable robot card codes (Elxie_Firmware/docs/firmware/CODE_CARDS.md). */
export const robotCards: Record<string, Card> = { "12": "A", "13": "B" };

export function cardLabel(cardId: string) {
  const card = robotCards[cardId];
  return card ? `${cards[card]} card (${cardId})` : `Card ${cardId}`;
}

export function parseChild(value: unknown) {
  if (!value || typeof value !== "object") return null;
  if (!("name" in value) || typeof value.name !== "string") return null;
  const name = value.name.trim();
  if (!name || name.length > 14 || /\p{Cc}/u.test(name)) return null;
  if (!("card" in value) || (value.card !== "A" && value.card !== "B")) return null;
  const card: Card = value.card;
  return { name, card };
}

export function parseRobotId(value: unknown) {
  return typeof value === "string" && value.trim() && value.length <= 128 ? value.trim() : null;
}

/** The robot a confirmed child's link is scoped to. Scoping only, never an ownership check. */
function linkedRobot(family: Family, child: Child) {
  return child.profileLink?.robotId ?? family.robotId;
}

/** Account-confirmed robot profile IDs for this robot: the app keeps and uploads only these. */
export function confirmedProfileIds(family: Family, robotId: string) {
  return new Set(family.children.filter(child => child.robotRegistration === "confirmed" && child.robotProfileId &&
    linkedRobot(family, child) === robotId).map(child => child.robotProfileId!));
}

export function resolveActiveChild(family: Family, companion?: ActiveSelection) {
  if (!companion || !companion.activeProfileId) return null;
  return family.children.find(child => child.robotProfileId === companion.activeProfileId &&
    child.robotRegistration === "confirmed" && linkedRobot(family, child) === companion.robotId) ?? null;
}

/** null selection → Add child; unmatched → the occupied message; matched → no prompt. */
export function activeSelectionKind(family: Family, companion?: ActiveSelection) {
  if (!companion) return "unknown" as const;
  if (companion.activeProfileId === null) return "none" as const;
  return resolveActiveChild(family, companion) ? "matched" as const : "unmatched" as const;
}

export function activeChildPrompt(family: Family, companion?: ActiveSelection) {
  switch (activeSelectionKind(family, companion)) {
    case "unknown": return "Reading ELXIE’s active child. Reconnect if this does not finish.";
    case "none": return "No child is selected on ELXIE. Add or link a child to continue.";
    case "unmatched": return OCCUPIED_MESSAGE;
    default: return null;
  }
}
