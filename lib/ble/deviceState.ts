import type { ProductChannel } from "./productChannel";
import { BleError, ProductResponseError } from "./errors";

export type Owner = "none" | "remote" | "app";
export type Activity = "idle" | "freeRide" | "game" | "blocks" | "pairing";
export type Battery = { robotBatteryPct: number | null; remoteBatteryPct: number | null; remoteConnected: boolean | null };
export type DeviceState = Battery & { activity: Activity; owner: Owner };

export type ActiveProfile = { generation: string; selectionRevision: string; activeProfileId: string | null };
export type CompanionIdentity = ActiveProfile & { robotId: string; name: string; petScore?: number | null };
export type CompanionState = DeviceState & { companion: CompanionIdentity };

function withSelection(companion: CompanionIdentity, selection: ActiveProfile): CompanionIdentity {
  const selected = { ...companion, ...selection };
  if (companion.petScore !== undefined && companion.activeProfileId !== selection.activeProfileId) selected.petScore = null;
  return selected;
}

type DeviceHello = {
  protocol: { major: number; minor: number };
  firmware: string;
  capabilities: string[];
};

export async function helloDevice(channel: ProductChannel) {
  const hello = await channel.request<DeviceHello>("device.hello", {
    client: { name: "elxie-pwa", version: "0.1.0" }, protocol: { major: 1, minor: 2 }, // 1.2: this app plays missions 3.3-3.5
  }, { timeoutMs: 2000, timeoutError: () => new BleError("HELLO_TIMEOUT", "device.hello timed out") });
  if (hello.protocol.major !== 1) throw new ProductResponseError("VERSION_MISMATCH", false);
  return hello;
}

export function readDeviceState(channel: ProductChannel) {
  return channel.request<DeviceState & { companion?: CompanionIdentity }>("device.getState");
}

/** Firmware remains responsible for authorizing protected reads. */
export function watchCompanionState(
  channel: ProductChannel,
  onState: (state: CompanionState | null, switched: boolean) => void,
  onError: (error: unknown) => void,
) {
  let state: CompanionState | null = null;
  let newest: ActiveProfile | undefined;
  let published: CompanionIdentity | undefined;
  let pending = false;
  let dirty = false;
  let closed = false;

  const compare = (a: ActiveProfile, b: ActiveProfile) =>
    a.generation !== b.generation
      ? BigInt(a.generation) > BigInt(b.generation) ? 1 : -1
      : BigInt(a.selectionRevision) > BigInt(b.selectionRevision) ? 1
        : a.selectionRevision === b.selectionRevision ? 0 : -1;

  function publish(snapshot: CompanionState) {
    const switched = !!published && published.generation === snapshot.companion.generation &&
      published.activeProfileId !== snapshot.companion.activeProfileId;
    published = snapshot.companion;
    state = snapshot;
    newest = snapshot.companion;
    onState(snapshot, switched);
  }

  async function refresh(retry = true): Promise<void> {
    if (closed) return;
    if (pending) { dirty = true; return; }
    pending = true;
    dirty = false;
    try {
      const snapshot = await readDeviceState(channel);
      if (closed) return;
      if (!snapshot.companion) throw new Error("Missing ELXIE companion state");
      const companion = snapshot.companion;
      if (newest && BigInt(companion.generation) < BigInt(newest.generation)) {
        if (!retry) throw new Error("ELXIE device state is from an earlier generation");
        dirty = true;
        return;
      }
      const selected = newest?.generation === companion.generation && compare(newest, companion) > 0
        ? withSelection(companion, newest) : companion;
      if (retry && companion.petScore !== undefined && selected.activeProfileId !== companion.activeProfileId) dirty = true;
      if (state && state.companion.generation !== selected.generation) {
        state = null;
        onState(null, false);
      }
      publish({ ...snapshot, companion: selected });
    } catch (error) {
      if (closed) return;
      state = null;
      onState(null, false);
      dirty = false;
      if (error instanceof ProductResponseError && error.code === "UNAUTHORIZED") {
        closed = true;
        unsubscribe();
        unsubscribeState();
      }
      onError(error);
    } finally {
      pending = false;
      if (!closed && dirty) void refresh(false);
    }
  }

  const unsubscribe = channel.subscribe<ActiveProfile>("profile.changed", profile => {
    if (newest) {
      const order = compare(profile, newest);
      if (order < 0) return;
      if (order === 0) {
        if (profile.activeProfileId !== newest.activeProfileId) void refresh();
        return;
      }
    }
    const gap = newest?.generation === profile.generation &&
      BigInt(profile.selectionRevision) > BigInt(newest.selectionRevision) + BigInt(1);
    newest = profile;
    if (state && profile.generation === state.companion.generation && !gap) {
      const previous = state.companion;
      publish({ ...state, companion: withSelection(previous, profile) });
      if (previous.petScore !== undefined && previous.activeProfileId !== profile.activeProfileId) void refresh();
      return;
    }
    if (state) { state = null; onState(null, false); }
    if (!pending) void refresh();
  });
  // This event has no selection cursor in 0.3.0; read authoritative state again.
  const unsubscribeState = channel.subscribe("device.stateChanged", () => { void refresh(); });
  void refresh();
  return () => { closed = true; unsubscribe(); unsubscribeState(); };
}
