"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { CompanionState } from "@/lib/ble/deviceState";
import { bleErrorMessage } from "@/lib/ble/errors";
import { BleError } from "@/lib/ble/errors";
import { initialRide, type RideState } from "@/lib/ble/freeRide";
import { ProtocolClient } from "@/lib/ble/protocolClient";
import { BleTransport, type VmChannel } from "@/lib/ble/transport";
import { useAppAuth } from "@/lib/ui/useAppAuth";
import { companionFixtureStorage } from "@/lib/robot/mockSync/cache";
import { productionRobotId } from "@/lib/ble/missionSync";
import { missionStorage } from "@/lib/ble/missionCache";
import { missionSyncError, type MissionView } from "@/lib/ble/missionSync";
import { activeSelectionKind, confirmedProfileIds, isTestRobot, resolveActiveChild, type Family } from "@/lib/domain/family";
import type { MissionInput, MissionState } from "@/lib/domain/ruleMission";
import type { MissionCommand } from "@/lib/domain/rules";

// Development server only; see .env.example.
const testRobotEnabled = process.env.NODE_ENV === "development" && process.env.NEXT_PUBLIC_ELXIE_TEST_ROBOT === "true";

export type BleStatus = "disconnected" | "connecting" | "connected";

type ConnectionSnapshot = {
  missionView: MissionView | null;
  missionStatus: string;
  retryMissionSync: () => void;
  profileLinkSupported: boolean;
  beginProfileLink: (robotId: string) => Promise<{ linkId: string; cardId: string }>;
  linkProfile: (robotId: string, input: { linkId: string; profileId: string; name: string }, cardId: string) => Promise<{ profileId: string; cardId: string }>;
  companion: CompanionState | null;
  companionSwitch: number;
  companionError: string | null;
  /** Whether the robot's active child belongs to the signed-in account ("unknown" until both are known). */
  selectionKind: "unknown" | "none" | "matched" | "unmatched";
  /** Development only: a robot without child profiles, treated as matched. Its progress is never saved. */
  testRobot: boolean;
  /** Name of the robot's active child when it belongs to this account. */
  activeChildName: string | null;
  status: BleStatus;
  connectionLost: boolean;
  deviceName: string | null;
  firmwareVersion: string | null;
  isModalOpen: boolean;
  openModal: () => void;
  closeModal: () => void;
  connect: () => Promise<void>;
  disconnect: () => void;
};
type BatterySnapshot = { robot: number | null; remote: number | null };
type ControlSnapshot = {
  status: BleStatus;
  rideState: RideState;
  confirmControl: (target: "app" | "remote") => Promise<boolean>;
  steer: (dx: number, dy: number) => void;
  releaseSteering: () => void;
  pauseForExit: () => Promise<void> | undefined;
  openRidePage: () => void;
  closeRidePage: () => void;
  resumeRide: () => void;
  leaveRide: () => void;
  setLedColor: (r: number, g: number, b: number) => Promise<void>;
  honk: () => Promise<void>;
};

type RuleMissionSnapshot = {
  /** Mission 3.3-3.5 open on ELXIE, or the last finished one. */
  mission: MissionState | null;
  joinMission: (attemptId: string) => Promise<void>;
  sendMissionRule: (attemptId: string, then: MissionCommand) => Promise<void>;
  sendMissionInput: (attemptId: string, input: MissionInput) => Promise<void>;
};

const ConnectionContext = createContext<ConnectionSnapshot | null>(null);
const BatteryContext = createContext<BatterySnapshot | null>(null);
const ControlContext = createContext<ControlSnapshot | null>(null);
const VmContext = createContext<VmChannel | null>(null);
const RuleMissionContext = createContext<RuleMissionSnapshot | null>(null);

export function BleProvider({ children }: { children: ReactNode }) {
  const { userId } = useAppAuth();
  const [missionView, setMissionView] = useState<MissionView | null>(null);
  const [missionParent, setMissionParent] = useState<string | null>(null);
  const [missionStatus, setMissionStatus] = useState("Progress has not synced yet.");
  const [missionAttempt, setMissionAttempt] = useState(0);
  const retryMissionSync = useCallback(() => setMissionAttempt(n => n + 1), []);
  const clientRef = useRef<ProtocolClient | null>(null);
  const ridePageOpen = useRef(false);
  const [profileLinkSupported, setProfileLinkSupported] = useState(false);
  const [companion, setCompanion] = useState<CompanionState | null>(null);
  const [companionSwitch, setCompanionSwitch] = useState(0);
  const switchSequence = useRef(0);
  const [companionError, setCompanionError] = useState<string | null>(null);
  const [status, setStatus] = useState<BleStatus>("disconnected");
  const [connectionLost, setConnectionLost] = useState(false);
  const [info, setInfo] = useState<{ name: string; firmware: string } | null>(null);
  const [rideState, setRideState] = useState(initialRide);
  const [vmChannel, setVmChannel] = useState<VmChannel | null>(null);
  const [mission, setMission] = useState<MissionState | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(true);
  const progressRobot = companion?.companion.robotId;
  const progressGeneration = companion?.companion.generation;
  // The signed-in account's children decide what is kept: robot pairing is not required.
  const [accountFamily, setAccountFamily] = useState<{ parent: string; family: Family } | null>(null);
  const family = accountFamily?.parent === userId && accountFamily?.family.robotId === progressRobot
    ? accountFamily?.family ?? null : null;
  const testRobot = isTestRobot(testRobotEnabled, status === "connected", rideState.capabilities);
  const selectionKind = testRobot ? "matched" : family && companion ? activeSelectionKind(family, companion.companion) : "unknown";
  const activeChildName = testRobot ? "Test child" : family && companion ? resolveActiveChild(family, companion.companion)?.name ?? null : null;
  const keepIds = family && progressRobot ? [...confirmedProfileIds(family, progressRobot)].sort().join(",") : "";

  useEffect(() => {
    if (!userId || !progressRobot || progressRobot === "4242001") return;
    let cancelled = false;
    const key = `elxie_family_${userId}_${progressRobot}`;
    void (async () => {
      try {
        const response = await fetch(`/api/children?robotId=${encodeURIComponent(progressRobot)}`, { cache: "no-store" });
        if (!response.ok) throw new Error("profiles unavailable");
        const data: Family = await response.json();
        if (cancelled) return;
        setAccountFamily({ parent: userId, family: data });
        try { localStorage.setItem(key, JSON.stringify(data)); } catch {}
      } catch {
        // Offline: the last confirmed roster selects local data only; the backend rechecks uploads.
        let cached: Family | null = null;
        try { cached = JSON.parse(localStorage.getItem(key) ?? "null"); } catch {}
        if (!cancelled && cached?.robotId === progressRobot && Array.isArray(cached.children)) {
          setAccountFamily({ parent: userId, family: cached });
        }
      }
    })();
    return () => { cancelled = true; };
  }, [userId, missionAttempt, status, progressRobot]);

  useEffect(() => {
    let cancelled = false;
    let running = false;
    const current = () => !cancelled;
    async function sync() {
      if (running || !userId) return;
      running = true;
      let storage: ReturnType<typeof missionStorage> | undefined;
      try {
        if (process.env.NODE_ENV === "development" && progressRobot === "4242001" && progressGeneration) {
          storage = companionFixtureStorage(progressGeneration);
          const saved = await storage.load();
          if (cancelled) return;
          setMissionParent(userId);
          setMissionView(saved?.view ?? null);
          const client = clientRef.current;
          if (status !== "connected" || !client) return;
          setMissionStatus("Syncing fixture progress…");
          await client.syncMissions(progressRobot, storage, current);
          if (!cancelled) setMissionStatus("Fixture progress saved on this device.");
          return;
        }
        // This hint selects an offline cache only. Pairing is not required for sync.
        let cachedRobot: string | null = null;
        try { cachedRobot = localStorage.getItem(`elxie_mission_robot_${userId}`); } catch {}
        const robotId = progressRobot ?? cachedRobot;
        if (!robotId) return;
        storage = missionStorage(userId, robotId);
        const saved = await storage.load();
        if (cancelled) return;
        setMissionParent(userId);
        setMissionView(!progressGeneration || saved?.view.generation === progressGeneration ? saved?.view ?? null : null);
        const client = clientRef.current;
        if (status !== "connected" || !client || !progressRobot) {
          setMissionStatus("Offline · Showing the last saved robot progress.");
          return;
        }
        if (selectionKind !== "matched") {
          // No matching active child: nothing is pulled, stored, uploaded or acknowledged.
          setMissionStatus(selectionKind === "unmatched" ? "Progress sync skipped: ELXIE’s active child is not on this account."
            : selectionKind === "none" ? "Progress sync waits until a child is selected on ELXIE." : "Loading your family profiles…");
          return;
        }
        if (!client.supportsMissionSync()) {
          setMissionStatus("This firmware does not advertise sync.progress. Update ELXIE’s firmware.");
          return;
        }
        try { localStorage.setItem(`elxie_mission_robot_${userId}`, progressRobot); } catch {}
        const keep = new Set(keepIds.split(",").filter(Boolean));
        setMissionStatus("Syncing mission progress…");
        await client.syncMissions(progressRobot, storage, current, undefined, id => keep.has(id));
        if (!cancelled) setMissionStatus("Mission progress saved on this device and in the cloud.");
      } catch (error) {
        if (!cancelled) setMissionStatus(missionSyncError(error));
      } finally {
        if (storage && !cancelled) {
          try {
            const saved = await storage.load();
            if (!cancelled) setMissionView(!progressGeneration || saved?.view.generation === progressGeneration ? saved?.view ?? null : null);
          } catch { if (!cancelled) setMissionStatus("Couldn’t open saved progress. Free browser storage and retry."); }
        }
        running = false;
      }
    }
    void sync();
    window.addEventListener("online", sync);
    return () => { cancelled = true; window.removeEventListener("online", sync); };
    // A change to an unmatched selection or the account roster cancels in-flight work via `current`.
  }, [userId, status, progressRobot, progressGeneration, missionAttempt, selectionKind, keepIds]);

  useEffect(() => {
    if (status !== "connected") return;
    const beforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "Reloading disconnects ELXIE.";
    };
    window.addEventListener("beforeunload", beforeUnload);
    return () => window.removeEventListener("beforeunload", beforeUnload);
  }, [status]);

  const openModal = useCallback(() => setIsModalOpen(true), []);
  const closeModal = useCallback(() => setIsModalOpen(false), []);

  const clearConnection = useCallback(() => {
    setStatus("disconnected");
    setProfileLinkSupported(false);
    setInfo(null);
    setCompanion(null);
    setCompanionSwitch(0);
    setCompanionError(null);
    setRideState(initialRide);
    setVmChannel(null);
    setMission(null);
  }, []);

  const connect = useCallback(async () => {
    if (clientRef.current) return;
    const allowFixture = process.env.NODE_ENV === "development";
    const client = new ProtocolClient(new BleTransport({ includeSyncFixture: allowFixture }), allowFixture);
    clientRef.current = client;
    setStatus("connecting");
    setConnectionLost(false);
    let ready = false;
    let previousActivity: CompanionState["activity"] | undefined;

    client.onCompanionState = (state, switched) => {
      if (clientRef.current !== client) return;
      if (state) {
        // A finished mission: Adventure 1 runs as "game", Card Magic (Adventure 2) in Blocks mode.
        if ((previousActivity === "game" || previousActivity === "blocks") && state.activity === "idle") retryMissionSync();
        previousActivity = state.activity;
      }
      setCompanion(state);
      if (state) setCompanionError(null);
      if (!state) setCompanionSwitch(0);
      if (switched) setCompanionSwitch(++switchSequence.current);
    };
    client.onCompanionError = error => {
      if (clientRef.current === client) setCompanionError(bleErrorMessage(error));
    };
    client.onMission = state => {
      if (clientRef.current === client) setMission(state);
    };
    client.ride.onChange = state => {
      if (clientRef.current === client) setRideState(state);
    };
    client.onConnectionChange(connected => {
      if (connected || clientRef.current !== client) return;
      clientRef.current = null;
      clearConnection();
      setConnectionLost(ready);
      setIsModalOpen(true);
    });

    try {
      const device = await client.connect();
      if (clientRef.current !== client) {
        client.disconnect();
        return;
      }
      if (ridePageOpen.current) client.ride.openPage();
      ready = true;
      setInfo(device);
      setProfileLinkSupported(client.supportsProfileLink());
      setVmChannel(client.getVmChannel());
      setStatus("connected");
      setIsModalOpen(false);
    } catch (error) {
      if (clientRef.current === client) {
        clientRef.current = null;
        clearConnection();
      }
      throw error;
    }
  }, [clearConnection, retryMissionSync]);

  const disconnect = useCallback(() => {
    const client = clientRef.current;
    clientRef.current = null;
    client?.disconnect();
    setConnectionLost(false);
    clearConnection();
  }, [clearConnection]);

  const confirmControl = useCallback(async (target: "app" | "remote") =>
    clientRef.current?.ride.confirmControl(target) ?? false, []);
  const steer = useCallback((dx: number, dy: number) => clientRef.current?.ride.steer(dx, dy), []);
  const releaseSteering = useCallback(() => clientRef.current?.ride.releaseSteering(), []);
  const pauseForExit = useCallback(() => clientRef.current?.ride.pauseForExit(), []);
  const openRidePage = useCallback(() => {
    ridePageOpen.current = true;
    clientRef.current?.ride.openPage();
  }, []);
  const closeRidePage = useCallback(() => {
    ridePageOpen.current = false;
    clientRef.current?.ride.closePage();
  }, []);
  const resumeRide = useCallback(() => clientRef.current?.ride.resume(), []);
  const leaveRide = useCallback(() => clientRef.current?.ride.leave(), []);

  const setLedColor = useCallback(async (r: number, g: number, b: number) => {
    if (!clientRef.current) throw new BleError("DISCONNECTED", "ELXIE disconnected");
    await clientRef.current.ride.feedback("feedback.setLedColor", { r, g, b });
  }, []);
  const honk = useCallback(async () => {
    if (!clientRef.current) throw new BleError("DISCONNECTED", "ELXIE disconnected");
    await clientRef.current.ride.feedback("feedback.honk", { durationMs: 400 });
  }, []);

  const joinMission = useCallback(async (attemptId: string) => {
    if (!clientRef.current) throw new BleError("DISCONNECTED", "ELXIE disconnected");
    await clientRef.current.joinMission(attemptId);
  }, []);
  const sendMissionRule = useCallback(async (attemptId: string, then: MissionCommand) => {
    if (!clientRef.current) throw new BleError("DISCONNECTED", "ELXIE disconnected");
    await clientRef.current.sendMissionRule(attemptId, then);
  }, []);
  const sendMissionInput = useCallback(async (attemptId: string, input: MissionInput) => {
    if (!clientRef.current) throw new BleError("DISCONNECTED", "ELXIE disconnected");
    await clientRef.current.sendMissionInput(attemptId, input);
  }, []);

  const beginProfileLink = useCallback(async (robotId: string) => {
    if (!clientRef.current) throw new BleError("DISCONNECTED", "ELXIE disconnected");
    return clientRef.current.beginProfileLink(robotId);
  }, []);
  const linkProfile = useCallback(async (robotId: string, input: { linkId: string; profileId: string; name: string }, cardId: string) => {
    if (!clientRef.current) throw new BleError("DISCONNECTED", "ELXIE disconnected");
    return clientRef.current.linkProfile(robotId, input, cardId);
  }, []);

  const connection = useMemo<ConnectionSnapshot>(() => ({
    missionView: missionParent === userId && (progressRobot ? missionView?.robotId === progressRobot : productionRobotId(missionView?.robotId)) &&
      (!progressGeneration || missionView?.generation === progressGeneration) ? missionView : null,
    missionStatus, retryMissionSync,
    profileLinkSupported, beginProfileLink, linkProfile,
    companion, companionSwitch, companionError, selectionKind, testRobot, activeChildName, status, connectionLost, deviceName: info?.name ?? null, firmwareVersion: info?.firmware ?? null,
    isModalOpen, openModal, closeModal, connect, disconnect,
  }), [missionParent, userId, progressRobot, progressGeneration, missionView, missionStatus, retryMissionSync, profileLinkSupported, companion, companionSwitch, companionError, selectionKind, testRobot, activeChildName, status, connectionLost, info, isModalOpen, openModal, closeModal, connect, disconnect, beginProfileLink, linkProfile]);
  const { robotBatteryPct, remoteBatteryPct } = rideState;
  const battery = useMemo<BatterySnapshot>(() => ({
    robot: robotBatteryPct, remote: remoteBatteryPct,
  }), [robotBatteryPct, remoteBatteryPct]);
  const control = useMemo<ControlSnapshot>(() => ({
    status, rideState, confirmControl, steer, releaseSteering, pauseForExit, openRidePage, closeRidePage, resumeRide, leaveRide, setLedColor, honk,
  }), [status, rideState, confirmControl, steer, releaseSteering, pauseForExit, openRidePage, closeRidePage, resumeRide, leaveRide, setLedColor, honk]);

  const ruleMission = useMemo<RuleMissionSnapshot>(() => ({ mission, joinMission, sendMissionRule, sendMissionInput }),
    [mission, joinMission, sendMissionRule, sendMissionInput]);

  return <ConnectionContext.Provider value={connection}>
    <BatteryContext.Provider value={battery}>
      <ControlContext.Provider value={control}>
        <RuleMissionContext.Provider value={ruleMission}>
          <VmContext.Provider value={vmChannel}>{children}</VmContext.Provider>
        </RuleMissionContext.Provider>
      </ControlContext.Provider>
    </BatteryContext.Provider>
  </ConnectionContext.Provider>;
}

// The embedded Blocks bridge consumes the shared connection and its binary channel.
export function useBleContext() {
  const connection = useBleConnection();
  const vmChannel = useContext(VmContext);
  return { ...connection, vmChannel };
}

export function useBleConnection() {
  const value = useContext(ConnectionContext);
  if (!value) throw new Error("useBleConnection must be used inside BleProvider");
  return value;
}

export function useRuleMission() {
  const value = useContext(RuleMissionContext);
  if (!value) throw new Error("useRuleMission must be used inside BleProvider");
  return value;
}

export function useBleBattery() {
  const value = useContext(BatteryContext);
  if (!value) throw new Error("useBleBattery must be used inside BleProvider");
  return value;
}

export function useBleControls() {
  const value = useContext(ControlContext);
  if (!value) throw new Error("useBleControls must be used inside BleProvider");
  return value;
}
