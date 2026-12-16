import type { Card, Child } from "../family";

// Provisional reader IDs from the companion plan. Keep wire values out of the UI.
export const cardIds = { A: "10100101", B: "01011010" } as const;
export type Profile = { cardId: string; slot: number };
export type ProfileList = {
  profiles: Profile[];
  activeCardId: string | null;
  activeCardSource: "inserted" | "restored" | "default";
};
export type Registration = Profile & { accepted: boolean; reason?: string };

export interface RobotLink {
  listProfiles(): Promise<ProfileList>;
  registerProfile(profile: Profile): Promise<Registration>;
  onProfileChange(listener: () => void): () => void;
}

export function profileFor(card: Card): Profile {
  return { cardId: cardIds[card], slot: card === "A" ? 1 : 2 };
}

export function activeChild(children: Child[], id: string | null) {
  return children.find(child => cardIds[child.card] === id) ?? children[0];
}

export async function syncProfiles(link: RobotLink, children: Child[]) {
  let state = await link.listProfiles();
  for (const child of children) {
    const profile = profileFor(child.card);
    if (state.profiles.some(p => p.cardId === profile.cardId && p.slot === profile.slot)) continue;
    if (state.profiles.some(p => p.cardId === profile.cardId || p.slot === profile.slot)) {
      throw new Error("This ELXIE already has a different card in that slot.");
    }
    const result = await link.registerProfile(profile);
    if (result.accepted !== true || result.slot !== profile.slot || result.cardId !== profile.cardId) {
      throw new Error("ELXIE couldn’t register the card.");
    }
    state = await link.listProfiles();
    if (!state.profiles.some(p => p.cardId === profile.cardId && p.slot === profile.slot)) {
      throw new Error("ELXIE hasn’t confirmed the card yet.");
    }
  }
  return state;
}
