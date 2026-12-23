import { cardIds, profileFor, type Profile, type ProfileList, type Registration } from "../RobotLink";

type Memory = Pick<Storage, "getItem" | "setItem">;

export class SimRobot {
  private state: ProfileList = { profiles: [], activeCardId: null, activeCardSource: "default" };
  private readonly key: string;

  constructor(private storage: Memory, parentId: string) {
    this.key = "elxie_sim_robot_v1:" + parentId;
    this.restart();
  }

  restart() {
    let flash;
    try {
      flash = JSON.parse(this.storage.getItem(this.key) ?? "null");
    } catch {
      flash = null;
    }
    // Either card may be registered first. Preserve that default across restarts.
    const registered: unknown[] = Array.isArray(flash?.registered) ? flash.registered : [];
    const profiles = [profileFor("A"), profileFor("B")]
      .filter(p => registered.includes(p.cardId))
      .sort((a, b) => registered.indexOf(a.cardId) - registered.indexOf(b.cardId));
    const restored = profiles.find(p => p.cardId === flash?.lastActiveCardId);
    this.state = {
      profiles,
      activeCardId: (restored ?? profiles[0])?.cardId ?? null,
      activeCardSource: restored ? "restored" : "default",
    };
  }

  private commit(next: ProfileList) {
    this.storage.setItem(this.key, JSON.stringify({
      registered: next.profiles.map(p => p.cardId),
      lastActiveCardId: next.activeCardSource === "default" ? null : next.activeCardId,
    }));
    this.state = next;
  }

  list(): ProfileList {
    return structuredClone(this.state);
  }

  register(profile: Profile): Registration {
    const expected = profile.slot === 1 ? cardIds.A : profile.slot === 2 ? cardIds.B : null;
    if (profile.cardId !== expected) return { ...profile, accepted: false };
    if (!this.state.profiles.some(p => p.cardId === profile.cardId)) {
      this.commit({
        ...this.state, profiles: [...this.state.profiles, { ...profile }],
        activeCardId: this.state.activeCardId ?? profile.cardId,
      });
    }
    return { ...profile, accepted: true };
  }

  insert(cardId: string) {
    if (!this.state.profiles.some(p => p.cardId === cardId)) throw new Error("Register this card first.");
    if (cardId !== this.state.activeCardId || this.state.activeCardSource === "default") {
      this.commit({ ...this.state, activeCardId: cardId, activeCardSource: "inserted" });
    } else {
      this.state.activeCardSource = "inserted";
    }
  }
}
