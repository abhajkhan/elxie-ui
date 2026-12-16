export const cards = { A: "Owl", B: "Turtle" } as const;
export type Card = keyof typeof cards;
export type Child = {
  childId: string;
  name: string;
  card: Card;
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
