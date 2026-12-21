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
export type Family = { children: Child[]; robotId?: string };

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

// Only server-provisioned pairing is authoritative. Legacy robotId was a preference.
export function authorizedRobotId(record: { pairedRobotId?: string } | null, requested?: string | null) {
  const paired = parseRobotId(record?.pairedRobotId);
  return paired && (!requested || requested === paired) ? paired : null;
}

export function resolveActiveChild(family: Family, companion?: { robotId: string; activeProfileId: string | null }) {
  if (!companion || !companion.activeProfileId || family.robotId !== companion.robotId) return null;
  return family.children.find(child => child.robotProfileId === companion.activeProfileId && child.robotRegistration === "confirmed") ?? null;
}

export function activeChildPrompt(family: Family, companion?: { robotId: string; activeProfileId: string | null }) {
  if (!companion) return "Reading ELXIE’s active child. Reconnect if this does not finish.";
  if (companion.activeProfileId === null) return "Insert a linked profile card into ELXIE to select a child.";
  if (!resolveActiveChild(family, companion)) return "This ELXIE or active profile is not linked to your family. Link the matching physical card to continue.";
  return null;
}
