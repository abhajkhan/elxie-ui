"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { CompanionState } from "@/lib/ble/deviceState";
import { bleErrorMessage } from "@/lib/ble/errors";
import { BleError } from "@/lib/ble/errors";
import { initialRide, type RideState } from "@/lib/ble/freeRide";
import { ProtocolClient } from "@/lib/ble/protocolClient";
import type { VmChannel } from "@/lib/ble/transport";

export type BleStatus = "disconnected" | "connecting" | "connected";

type ConnectionSnapshot = {
  profileLinkSupported: boolean;
  beginProfileLink: (robotId: string) => Promise<{ linkId: string; cardId: string }>;
  linkProfile: (robotId: string, input: { linkId: string; profileId: string; name: string }, cardId: string) => Promise<{ profileId: string; cardId: string }>;
  companion: CompanionState | null;
  companionSwitch: number;
  companionError: string | null;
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
  resumeRide: () => void;
  leaveRide: () => void;
  setLedColor: (r: number, g: number, b: number) => Promise<void>;
  honk: () => Promise<void>;
};

const ConnectionContext = createContext<ConnectionSnapshot | null>(null);
const BatteryContext = createContext<BatterySnapshot | null>(null);
const ControlContext = createContext<ControlSnapshot | null>(null);
const VmContext = createContext<VmChannel | null>(null);

export function BleProvider({ children }: { children: ReactNode }) {
  const clientRef = useRef<ProtocolClient | null>(null);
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
  const [isModalOpen, setIsModalOpen] = useState(true);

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
  }, []);

  const connect = useCallback(async () => {
    if (clientRef.current) return;
    const client = new ProtocolClient();
    clientRef.current = client;
    setStatus("connecting");
    setConnectionLost(false);
    let ready = false;

    client.onCompanionState = (state, switched) => {
      if (clientRef.current !== client) return;
      setCompanion(state);
      if (state) setCompanionError(null);
      if (!state) setCompanionSwitch(0);
      if (switched) setCompanionSwitch(++switchSequence.current);
    };
    client.onCompanionError = error => {
      if (clientRef.current === client) setCompanionError(bleErrorMessage(error));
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
  }, [clearConnection]);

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

  const beginProfileLink = useCallback(async (robotId: string) => {
    if (!clientRef.current) throw new BleError("DISCONNECTED", "ELXIE disconnected");
    return clientRef.current.beginProfileLink(robotId);
  }, []);
  const linkProfile = useCallback(async (robotId: string, input: { linkId: string; profileId: string; name: string }, cardId: string) => {
    if (!clientRef.current) throw new BleError("DISCONNECTED", "ELXIE disconnected");
    return clientRef.current.linkProfile(robotId, input, cardId);
  }, []);

  const connection = useMemo<ConnectionSnapshot>(() => ({
    profileLinkSupported, beginProfileLink, linkProfile,
    companion, companionSwitch, companionError, status, connectionLost, deviceName: info?.name ?? null, firmwareVersion: info?.firmware ?? null,
    isModalOpen, openModal, closeModal, connect, disconnect,
  }), [profileLinkSupported, companion, companionSwitch, companionError, status, connectionLost, info, isModalOpen, openModal, closeModal, connect, disconnect, beginProfileLink, linkProfile]);
  const { robotBatteryPct, remoteBatteryPct } = rideState;
  const battery = useMemo<BatterySnapshot>(() => ({
    robot: robotBatteryPct, remote: remoteBatteryPct,
  }), [robotBatteryPct, remoteBatteryPct]);
  const control = useMemo<ControlSnapshot>(() => ({
    status, rideState, confirmControl, steer, releaseSteering, pauseForExit, resumeRide, leaveRide, setLedColor, honk,
  }), [status, rideState, confirmControl, steer, releaseSteering, pauseForExit, resumeRide, leaveRide, setLedColor, honk]);

  return <ConnectionContext.Provider value={connection}>
    <BatteryContext.Provider value={battery}>
      <ControlContext.Provider value={control}>
        <VmContext.Provider value={vmChannel}>{children}</VmContext.Provider>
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
