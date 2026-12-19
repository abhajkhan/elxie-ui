export type FixtureProfile = {
  id: string;
  name: string;
  stars: number;
  petScore: number;
};

type Cursor = { robotId: string; generation: string; revision: string };

export type FixtureSnapshot = Cursor & {
  activeProfileId: string | null;
  profiles: FixtureProfile[];
};

export type Transfer = Cursor & {
  transferId: string;
  activeProfileId: string | null;
  pageCount: number;
};

export type FixturePage = Cursor & {
  transferId: string;
  index: number;
  profile: FixtureProfile;
};

export interface FixtureSource {
  robotId: string;
  begin(): Promise<Transfer>;
  readPage(transferId: string, index: number): Promise<FixturePage>;
  acknowledgeReceipt(transferId: string): Promise<void>;
}

export interface FixtureCache {
  save(snapshot: FixtureSnapshot): Promise<void>;
}

const maxRevision = BigInt("18446744073709551615");
export function isUint64(value: unknown): value is string {
  return typeof value === "string" && /^(0|[1-9][0-9]{0,19})$/.test(value) && BigInt(value) <= maxRevision;
}

export function isOlder(incoming: FixtureSnapshot, saved: FixtureSnapshot) {
  if (incoming.generation !== saved.generation) {
    return BigInt(incoming.generation) < BigInt(saved.generation);
  }
  return BigInt(incoming.revision) < BigInt(saved.revision);
}

export async function pullFixture(
  source: FixtureSource,
  cache: FixtureCache,
  pageReceived?: (index: number) => void,
): Promise<FixtureSnapshot> {
  const { robotId, generation, revision, transferId, pageCount, activeProfileId } = await source.begin();
  if (robotId !== source.robotId || !transferId || !isUint64(generation) || !isUint64(revision) ||
      !Number.isInteger(pageCount) || pageCount < 0 || pageCount > 2) {
    throw new Error("The fixture robot returned an invalid sync session.");
  }

  const profiles: FixtureProfile[] = [];
  for (let index = 0; index < pageCount; index++) {
    const page = await source.readPage(transferId, index);
    const profile = page.profile;
    if (page.robotId !== robotId || page.generation !== generation || page.revision !== revision ||
        page.transferId !== transferId || page.index !== index || !profile?.id || !profile.name ||
        !Number.isInteger(profile.stars) || profile.stars < 0 || profile.stars > 3 ||
        !Number.isInteger(profile.petScore) || profile.petScore < 0 || profile.petScore > 100 ||
        profiles.some(item => item.id === profile.id)) {
      throw new Error("The fixture robot returned an invalid profile page.");
    }
    profiles.push(profile);
    pageReceived?.(index);
  }

  if (activeProfileId !== null && !profiles.some(profile => profile.id === activeProfileId)) {
    throw new Error("The fixture robot’s active profile is missing.");
  }

  const snapshot = { robotId, generation, revision, activeProfileId, profiles };
  await cache.save(snapshot);
  await source.acknowledgeReceipt(transferId);
  return snapshot;
}
