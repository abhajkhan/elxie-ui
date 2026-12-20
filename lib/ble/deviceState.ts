import { ProductResponseError, type ProductChannel } from "./productChannel";

export type Owner = "none" | "remote" | "app";
export type Activity = "idle" | "freeRide" | "game" | "blocks" | "pairing";
export type Battery = { robotBatteryPct: number | null; remoteBatteryPct: number | null; remoteConnected: boolean | null };
export type DeviceState = Battery & { activity: Activity; owner: Owner };

type ActiveProfile = { generation: string; selectionRevision: string; activeProfileId: string | null };
type CompanionIdentity = ActiveProfile & { robotId: string; name: string };
export type CompanionState = DeviceState & { companion: CompanionIdentity };

type DeviceHello = {
  protocol: { major: number; minor: number };
  firmware: string;
  capabilities: string[];
};

export class ProductHelloTimeout extends Error {}
export class CompanionAuthorizationUnavailable extends Error {
  constructor() { super("This ELXIE requires a device authorization flow that this app version does not support yet."); }
}

export async function helloDevice(channel: ProductChannel) {
  const hello = await channel.request<DeviceHello>("device.hello", {
    client: { name: "elxie-pwa", version: "0.1.0" }, protocol: { major: 1, minor: 1 },
  }, { timeoutMs: 2000, timeoutError: () => new ProductHelloTimeout("device.hello timed out") });
  if (hello.protocol.major !== 1) throw new Error("VERSION_MISMATCH");
  return hello;
}

export function requiresCompanionAuthorization(hello: DeviceHello) {
  return hello.capabilities.some(cap => cap === "profile.active" || cap === "profile.link" || cap === "sync.progress");
}

export function readDeviceState(channel: ProductChannel) {
  return channel.request<DeviceState & { companion?: CompanionIdentity }>("device.getState");
}

/**
 * Call with an already authorized device channel. The authorization operation
 * itself depends on the firmware claim/session contract.
 */
export function watchCompanionState(
  channel: ProductChannel,
  onState: (state: CompanionState | null) => void,
  onError: (error: unknown) => void,
) {
  let state: CompanionState | null = null;
  let buffered: ActiveProfile | undefined;
  let pending: Promise<void> | undefined;
  let closed = false;

  function isNewer(profile: ActiveProfile, previous: ActiveProfile) {
    return BigInt(profile.selectionRevision) > BigInt(previous.selectionRevision);
  }

  function refresh(retry = true) {
    if (pending) return;
    pending = readDeviceState(channel).then(snapshot => {
      if (closed) return;
      if (!snapshot.companion) throw new Error("Missing ELXIE companion state");
      const companion = snapshot.companion;
      const profile = buffered;
      buffered = undefined;
      // A card can change after the snapshot was made but before it arrived.
      if (profile && BigInt(profile.generation) > BigInt(companion.generation)) {
        if (!retry) throw new Error("ELXIE device state is from an earlier generation");
        buffered = profile;
        return;
      }
      state = {
        ...snapshot,
        companion: profile?.generation === companion.generation && isNewer(profile, companion)
          ? { ...companion, ...profile }
          : companion,
      };
      onState(state);
    }).catch(error => {
      buffered = undefined;
      if (closed) return;
      if (error instanceof ProductResponseError && error.code === "UNAUTHORIZED") {
        closed = true;
        unsubscribe();
        if (state) onState(null);
      }
      onError(error);
    }).finally(() => {
      pending = undefined;
      if (!closed && buffered) refresh(false);
    });
  }

  const unsubscribe = channel.subscribe<ActiveProfile>("profile.changed", profile => {
    if (state && profile.generation === state.companion.generation) {
      if (!isNewer(profile, state.companion)) return;
      state = { ...state, companion: { ...state.companion, ...profile } };
      onState(state);
      return;
    }
    const generation = BigInt(profile.generation);
    if (state && generation < BigInt(state.companion.generation)) return;
    if (state) {
      state = null;
      onState(null);
    }
    if (!buffered || generation > BigInt(buffered.generation) ||
        (profile.generation === buffered.generation && isNewer(profile, buffered))) buffered = profile;
    refresh();
  });
  refresh();
  return () => {
    closed = true;
    unsubscribe();
  };
}
