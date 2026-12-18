"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { incrementTrustLevel } from "@/lib/progressStore";
import { BleRobotLink } from "@/lib/robot/BleRobotLink";
import { initialRide, type RideState } from "@/lib/ble/freeRide";
import { ProtocolClient } from "@/lib/ble/protocolClient";
import type { VmChannel } from "@/lib/ble/transport";
import type {
  AnyProtocolMessage,
  CanonicalGameId,
  DeviceInfoPayload,
  GameResultPayload,
  GameFeedbackPayload,
  GameStartedPayload,
  GameStatePayload,
  InputPayload,
  JoyStickDir,
  ProtocolErrorPayload,
  SignalChangeEventPayload,
  TaskStartedPayload,
  TelemetryPayload,
} from "@/types/protocol";

export type BleStatus = "disconnected" | "connecting" | "connected";

export type GameFeedbackEvent = { sequence: number; payload: GameFeedbackPayload };

export type BleContextValue = {
  profileLink: BleRobotLink | null;
  status: BleStatus;
  connectionLost: boolean;
  isHandshakeComplete: boolean;
  deviceName: string | null;
  deviceInfo: DeviceInfoPayload | null;
  telemetry: TelemetryPayload | null;
  gameState: GameStatePayload | null;
  gameResult: GameResultPayload | null;
  gameFeedbackEvents: GameFeedbackEvent[];
  signalChangeEvent: SignalChangeEventPayload | null;
  protocolError: ProtocolErrorPayload | null;
  lastMessage: AnyProtocolMessage | null;
  controlOwner: "app" | "remote" | "none";
  robotState: "IDLE" | "RC" | "GAME" | string;
  /** Elxie Blocks VM service on the shared connection; null on game-only firmware. */
  vmChannel: VmChannel | null;
  isModalOpen: boolean;
  openModal: () => void;
  closeModal: () => void;
  connect: () => Promise<void>;
  disconnect: () => void;

  // Protocol v1 Semantic Actions
  requestDeviceInfo: () => Promise<DeviceInfoPayload | null>;
  sendInput: (payload: InputPayload) => Promise<void>;
  sendJoystickInput: (direction: "up" | "down" | "left" | "right" | "none", magnitude?: number) => Promise<void>;
  sendDirectionInput: (
    direction: JoyStickDir,
  ) => Promise<void>;
  sendButtonInput: (
    button: "up" | "down" | "left" | "right" | "select" | "back" | "start" | "stop",
    pressed: boolean,
  ) => Promise<void>;
  setLedColor: (r: number, g: number, b: number) => Promise<void>;
  honk: (durationMs?: number) => Promise<void>;
  startGame: (
    game: CanonicalGameId,
    level?: number,
  ) => Promise<GameStartedPayload | null>;
  startTask: (
    game: CanonicalGameId,
    level: number,
    taskId: number,
  ) => Promise<TaskStartedPayload | null>;
  runSeq: (game: CanonicalGameId, level: number) => Promise<void>;
  abortGame: () => Promise<void>;
  acknowledgeResultsSync: (accepted: boolean) => Promise<void>;
  stop: () => Promise<void>;
};

const TRUST_DECAY_INTERVAL_MS = 30000;
const TRUST_DECAY_AMOUNT = -3;

const BleContext = createContext<BleContextValue | null>(null);
type ConnectionSnapshot = Pick<BleContextValue, "profileLink" | "status" | "connectionLost" | "isHandshakeComplete" | "deviceName" | "deviceInfo" | "isModalOpen" | "openModal" | "closeModal" | "connect" | "disconnect" | "setLedColor">;
type BatterySnapshot = { robot: number | null; remote: number | null };
type ControlSnapshot = Pick<BleContextValue, "status" | "telemetry" | "robotState" | "sendJoystickInput" | "setLedColor" | "honk" | "stop"> & {
  rideState: RideState;
  confirmControl: (target: "app" | "remote") => Promise<boolean>;
  steer: (dx: number, dy: number) => void;
  pauseForExit: () => void;
  leave: () => void;
};
const ConnectionContext = createContext<ConnectionSnapshot | null>(null);
const BatteryContext = createContext<BatterySnapshot | null>(null);
const ControlContext = createContext<ControlSnapshot | null>(null);


export function BleProvider({ children }: { children: ReactNode }) {
  const [profileLink, setProfileLink] = useState<BleRobotLink | null>(null);
  const clientRef = useRef<ProtocolClient | null>(null);
  const lastHoldTimeRef = useRef<number>(0);
  const lastDecayTimeRef = useRef<number>(0);
  const gameFeedbackSequenceRef = useRef(0);

  const [status, setStatus] = useState<BleStatus>("disconnected");
  const [connectionLost, setConnectionLost] = useState(false);
  const [isHandshakeComplete, setIsHandshakeComplete] = useState<boolean>(false);
  const [deviceName, setDeviceName] = useState<string | null>(null);
  const [deviceInfo, setDeviceInfo] = useState<DeviceInfoPayload | null>(null);
  const [telemetry, setTelemetry] = useState<TelemetryPayload | null>(null);
  const [gameState, setGameState] = useState<GameStatePayload | null>(null);
  const [gameResult, setGameResult] = useState<GameResultPayload | null>(null);
  const [gameFeedbackEvents, setGameFeedbackEvents] = useState<GameFeedbackEvent[]>([]);
  const [signalChangeEvent, setSignalChangeEvent] = useState<SignalChangeEventPayload | null>(null);
  const [protocolError, setProtocolError] = useState<ProtocolErrorPayload | null>(null);
  const [lastMessage, setLastMessage] = useState<AnyProtocolMessage | null>(null);
  const [rideState, setRideState] = useState(initialRide);
  const [robotState, setRobotState] = useState<string>("IDLE");
  const [vmChannel, setVmChannel] = useState<VmChannel | null>(null);
  const [isModalOpen, setIsModalOpen] = useState<boolean>(true);

  // Initialize timers on mount
  useEffect(() => {
    lastHoldTimeRef.current = Date.now();
    lastDecayTimeRef.current = Date.now();
  }, []);

  // Trust decay if no touch input for 30 seconds
  useEffect(() => {
    const timer = setInterval(() => {
      const now = Date.now();
      if (lastHoldTimeRef.current === 0) return;
      const timeSinceLastTouch = now - lastHoldTimeRef.current;
      const timeSinceLastDecay = now - lastDecayTimeRef.current;

      if (
        timeSinceLastTouch >= TRUST_DECAY_INTERVAL_MS &&
        timeSinceLastDecay >= TRUST_DECAY_INTERVAL_MS
      ) {
        lastDecayTimeRef.current = now;
        incrementTrustLevel(TRUST_DECAY_AMOUNT);
      }
    }, 1000);

    return () => clearInterval(timer);
  }, []);

  // Process trust increment from telemetry touch events
  useEffect(() => {
    if (telemetry?.touch?.event) {
      const evt = telemetry.touch.event;
      if (evt === "touched") {
        const now = Date.now();
        if (now - lastHoldTimeRef.current > 1000) {
          lastHoldTimeRef.current = now;
          incrementTrustLevel(1);
        }
      }
    }
  }, [telemetry]);

  // Prevent accidental page reload/refresh when Bluetooth is connected
  useEffect(() => {
    if (status !== "connected") return;

    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      const warningMessage = "Bluetooth connection will be lost if you reload or leave this page. Are you sure you want to refresh?";
      event.returnValue = warningMessage;
      return warningMessage;
    };

    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => {
      window.removeEventListener("beforeunload", handleBeforeUnload);
    };
  }, [status]);

  const openModal = useCallback(() => setIsModalOpen(true), []);
  const closeModal = useCallback(() => setIsModalOpen(false), []);

  const clearState = useCallback(() => {
    console.info("[BleContext] Clearing BLE application state");
    setStatus("disconnected");
    setIsHandshakeComplete(false);
    setDeviceName(null);
    setProfileLink(null);
    setDeviceInfo(null);
    setTelemetry(null);
    setGameState(null);
    setGameResult(null);
    setGameFeedbackEvents([]);
    setSignalChangeEvent(null);
    gameFeedbackSequenceRef.current = 0;
    setProtocolError(null);
    setLastMessage(null);
    setRideState(initialRide);
    setRobotState("IDLE");
    setVmChannel(null);
  }, []);

  const connect = useCallback(async () => {
    console.info("[BleContext] Connect requested", { status });
    if (clientRef.current || status !== "disconnected") return;

    console.info("[BleContext] Connection state: connecting");
    setStatus("connecting");
    setConnectionLost(false);
    setProtocolError(null);

    const client = new ProtocolClient();
    clientRef.current = client;

    // Register Protocol v1 client subscribers
    client.onDeviceInfo((info) => setDeviceInfo(info));
    client.ride.onChange = state => {
      if (clientRef.current !== client) return;
      setRideState(state);
      setRobotState(state.activity);
    };
    client.onGameState((s) => setGameState(s));
    client.onGameResult((r) => setGameResult(r));
    client.onGameFeedback((feedback) => {
      const sequence = ++gameFeedbackSequenceRef.current;
      setGameFeedbackEvents((current) => [...current, { sequence, payload: feedback }].slice(-64));
    });
    client.onSignalChange((evt) => setSignalChangeEvent(evt));
    client.onConnectionChange((connected) => {
      if (connected || clientRef.current !== client) return;
      console.warn("[BleContext] Bluetooth connection lost");
      clientRef.current = null;
      clearState();
      setConnectionLost(true);
      setIsModalOpen(true);
    });
    client.onError((err) => setProtocolError(err));
    client.onMessage((msg) => setLastMessage(msg));

    try {
      console.info("[BleContext] Protocol client connect started");
      const info = await client.connect();
      if (clientRef.current !== client) { client.disconnect(); return; }
      setProfileLink(info?.capabilities?.profiles === true ? new BleRobotLink(client) : null);
      setDeviceInfo(info);
      setDeviceName(info?.name ?? "Elxie Robot");
      console.info("[BleContext] Connection state: connected");
      setStatus("connected");
      setConnectionLost(false);
      setIsHandshakeComplete(true);
      setVmChannel(client.getVmChannel());
      setIsModalOpen(false);
    } catch (error) {
      console.error("[BleContext] BLE connect/handshake flow failed", error);
      client.disconnect();
      if (clientRef.current !== client) throw error;
      clientRef.current = null;
      clearState();
      throw error;
    }
  }, [status, clearState]);

  const disconnect = useCallback(() => {
    console.info("[BleContext] Disconnect requested by application");
    setConnectionLost(false);
    if (clientRef.current) {
      const client = clientRef.current;
      clientRef.current = null;
      client.disconnect();
    }
    clearState();
  }, [clearState]);

  /* ─── Protocol v1 Action Wrappers ─────────────────────────────────── */

  const requestDeviceInfo = useCallback(async (): Promise<DeviceInfoPayload | null> => {
    if (!clientRef.current || !clientRef.current.isConnected()) return null;
    return clientRef.current.requestDeviceInfo();
  }, []);

  // Legacy game screens still consume this context. P2 removed their commands.
  const unsupported = useCallback(async (): Promise<never> => {
    throw new Error("This action is unavailable on Free Ride firmware.");
  }, []);
  const sendJoystickInput = unsupported;
  const confirmControl = useCallback(async (target: "app" | "remote") => {
    return clientRef.current?.ride.confirmControl(target) ?? false;
  }, []);
  const steer = useCallback((dx: number, dy: number) => clientRef.current?.ride.steer(dx, dy), []);
  const pauseForExit = useCallback(() => { void clientRef.current?.ride.pauseForExit(); }, []);
  const leave = useCallback(() => clientRef.current?.ride.leave(), []);
  const stop = useCallback(async () => { await clientRef.current?.ride.stop(); }, []);

  const setLedColor = useCallback(async (r: number, g: number, b: number): Promise<void> => {
    if (!clientRef.current || !clientRef.current.isConnected()) {
      throw new Error("BLE device is not connected.");
    }
    await clientRef.current.setLedColor(r, g, b);
  }, []);

  const honk = useCallback(async (durationMs?: number): Promise<void> => {
    if (!clientRef.current || !clientRef.current.isConnected()) {
      throw new Error("BLE device is not connected.");
    }
    await clientRef.current.honk(durationMs);
  }, []);

  // Preserve the complete legacy snapshot for game events and the standalone VM bridge.
  // Stable slices keep unrelated UI from subscribing to every incoming message.
  const connection = useMemo<ConnectionSnapshot>(() => ({
    profileLink, status, connectionLost, isHandshakeComplete, deviceName, deviceInfo,
    isModalOpen, openModal, closeModal, connect, disconnect, setLedColor,
  }), [profileLink, status, connectionLost, isHandshakeComplete, deviceName, deviceInfo, isModalOpen, openModal, closeModal, connect, disconnect, setLedColor]);
  const robotBattery = rideState.robotBatteryPct;
  const remoteBattery = rideState.remoteBatteryPct;
  const battery = useMemo<BatterySnapshot>(() => ({ robot: robotBattery, remote: remoteBattery }), [robotBattery, remoteBattery]);
  const control = useMemo<ControlSnapshot>(() => ({ status, telemetry, robotState, sendJoystickInput, setLedColor, honk, rideState, confirmControl, steer, pauseForExit, leave, stop }), [status, telemetry, robotState, sendJoystickInput, setLedColor, honk, rideState, confirmControl, steer, pauseForExit, leave, stop]);
  return (
    <BleContext.Provider
      value={{
        profileLink,
        status,
        connectionLost,
        isHandshakeComplete,
        deviceName,
        deviceInfo,
        telemetry,
        gameState,
        gameResult,
        gameFeedbackEvents,
        signalChangeEvent,
        protocolError,
        lastMessage,
        controlOwner: rideState.owner,
        robotState,
        vmChannel,
        isModalOpen,
        openModal,
        closeModal,
        connect,
        disconnect,
        requestDeviceInfo,
        sendInput: unsupported,
        sendJoystickInput,
        sendDirectionInput: unsupported,
        sendButtonInput: unsupported,
        setLedColor,
        honk,
        startGame: unsupported,
        startTask: unsupported,
        runSeq: unsupported,
        abortGame: unsupported,
        acknowledgeResultsSync: unsupported,
        stop,
      }}
    >
      <ConnectionContext.Provider value={connection}>
        <BatteryContext.Provider value={battery}>
          <ControlContext.Provider value={control}>{children}</ControlContext.Provider>
        </BatteryContext.Provider>
      </ConnectionContext.Provider>
    </BleContext.Provider>
  );
}

export function useBleContext() {
  const context = useContext(BleContext);

  if (!context) {
    throw new Error("useBleContext must be used inside BleProvider");
  }

  return context;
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
