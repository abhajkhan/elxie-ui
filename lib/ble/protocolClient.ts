"use client";
import { encode, object, validFrame } from "./product";
import type { Profile, ProfileList, Registration } from "../robot/RobotLink";

import { BleTransport, type VmChannel } from "./transport";
import {
  PROTOCOL_VERSION,
  type AckPayload,
  type AnyProtocolMessage,
  type ButtonInputPayload,
  type CanonicalGameId,
  type DeviceInfoPayload,
  type DirectionInputPayload,
  type GameResultPayload,
  type GameStartedPayload,
  type GameStatePayload,
  type HelloAckPayload,
  type InputPayload,
  type InboundProtocolMessage,
  type JoystickInputPayload,
  type LevelDefinitionAckPayload,
  type LevelDefinitionPayload,
  type PongPayload,
  type ProtocolEnvelope,
  type GameResultMessage,
  type GameFeedbackMessage,
  type GameFeedbackPayload,
  type LegacyGameResultMessage,
  type ProtocolErrorPayload,
  type ResultsSyncPayload,
  type TelemetryPayload,
  type JoyStickDir,
  type SignalChangeEventPayload,
  type SignalChangeMessage,
  type TaskStartedPayload,
} from "@/types/protocol";

type RequestResolver = {
  resolve: (response: unknown) => void;
  reject: (error: Error) => void;
  timeoutId: ReturnType<typeof setTimeout>;
  productOperation?: string;
};

type ProductHello = { protocol: { major: number }; firmware: string; capabilities: string[] };
type ProductState = {
  activity: "idle" | "freeRide" | "game" | "blocks" | "pairing";
  owner: "none" | "remote" | "app";
  robotBatteryPct: number | null;
  remoteBatteryPct: number | null;
  remoteConnected: boolean;
};
type ProductStatus = Pick<ProductState, "robotBatteryPct" | "remoteBatteryPct" | "remoteConnected"> & {
  remoteBatteryAgeMs: number | null;
};

class RequestTimeout extends Error {}

const productWriteChunkSize = 20;

export class ProtocolClient {
  private transport: BleTransport;
  private messageCounter = 0;
  private isHandshakeDone = false;
  private productFirmware = false;
  private statusTimer?: ReturnType<typeof setTimeout>;
  private remoteBatteryTimer?: ReturnType<typeof setTimeout>;
  onProductState?: (state: ProductState) => void;
  onProductBattery?: (robot: number | null, remote: number | null) => void;

  get usesProductProtocol() { return this.productFirmware; }
  private pendingRequests = new Map<string, RequestResolver>();

  private deviceInfoSubscribers = new Set<(info: DeviceInfoPayload) => void>();
  private telemetrySubscribers = new Set<(telemetry: TelemetryPayload) => void>();
  private gameStateSubscribers = new Set<(state: GameStatePayload) => void>();
  private gameResultSubscribers = new Set<(result: GameResultPayload) => void>();
  private gameFeedbackSubscribers = new Set<(feedback: GameFeedbackPayload) => void>();
  private signalChangeSubscribers = new Set<(event: SignalChangeEventPayload) => void>();
  private connectionSubscribers = new Set<(connected: boolean) => void>();
  private resultsSyncSubscribers = new Set<(sync: ResultsSyncPayload) => void>();
  private errorSubscribers = new Set<(error: ProtocolErrorPayload) => void>();
  private genericMessageSubscribers = new Set<(msg: AnyProtocolMessage) => void>();

  private unsubscribeTransportMessages: (() => void) | null = null;
  private unsubscribeTransportConnection: (() => void) | null = null;

  constructor(transport?: BleTransport) {
    this.transport = transport ?? new BleTransport();
    this.setupTransportListeners();
  }

  /**
   * Returns true if connected to the BLE transport and handshake is complete.
   */
  isConnected(): boolean {
    return this.transport.isConnected();
  }

  /**
   * Returns true once the selected firmware protocol has completed its handshake.
   */
  isHandshakeComplete(): boolean {
    return this.isConnected() && this.isHandshakeDone;
  }

  /**
   * Byte pipe to the Elxie Blocks VM service on the same connection, if the firmware has one.
   */
  getVmChannel(): VmChannel | null {
    return this.transport.getVmChannel();
  }

  /**
   * Connect transport, perform Protocol v1 handshake, and fetch device info.
   */
  async connect(deviceName?: string): Promise<DeviceInfoPayload | null> {
    console.info("[ProtocolClient] Beginning connection and handshake", { deviceName });
    this.productFirmware = false;
    await this.transport.connect(deviceName);
    console.info("[ProtocolClient] Transport connected; sending hello");

    try {
      const hello = await this.negotiateProduct();
      if (!hello) {
        const legacy = await this.sendHello();
        if (!legacy.accepted) {
          throw new Error(`ELXIE rejected the handshake (protocol ${legacy.protocolVersion}).`);
        }
        const info = await this.requestDeviceInfo();
        this.isHandshakeDone = true;
        return info;
      }

      this.productFirmware = true;
      const state = await this.sendProductRequest<ProductState>("device.getState");
      this.onProductState?.(state);
      this.updateProductBattery(state, state.remoteBatteryPct === null ? null : 0);
      if (hello.capabilities.includes("telemetry.status")) {
        await this.sendProductRequest("telemetry.subscribe", { groups: ["status"] });
      }

      // The current product contract retains this legacy identity request.
      // Firmware may complete the product connection without returning an ID.
      const info = await this.requestDeviceInfo().catch(() => null);
      if (!this.isConnected()) throw new Error("ELXIE disconnected during setup.");
      this.isHandshakeDone = true;
      return info && { ...info, firmware: hello.firmware };
    } catch (error) {
      console.error("[ProtocolClient] Connect/handshake failed", error);
      this.disconnect();
      throw error;
    }
  }

  private async negotiateProduct(): Promise<ProductHello | null> {
    try {
      const hello = await this.sendProductRequest<ProductHello>("device.hello", {
        client: { name: "elxie-pwa", version: "0.1.0" },
        protocol: { major: 1, minor: 0 },
      }, 2000);
      if (hello.protocol.major !== 1) throw new Error("ELXIE uses an unsupported Bluetooth protocol version.");
      return hello;
    } catch (error) {
      if (error instanceof RequestTimeout && this.isConnected()) return null;
      throw error;
    }
  }

  private async sendProductRequest<T>(name: string, data = {}, timeoutMs = 4000): Promise<T> {
    const id = this.generateMessageId();
    return this.sendCorrelatedRequest<T>(encode(name, data, id), id, name, timeoutMs, name);
  }

  private updateProductBattery(status: Omit<ProductStatus, "remoteBatteryAgeMs">, remoteAge: number | null) {
    this.clearProductBatteryTimers();
    const remoteFresh = status.remoteConnected && remoteAge !== null && remoteAge <= 10000;
    this.onProductBattery?.(status.robotBatteryPct, remoteFresh ? status.remoteBatteryPct : null);
    if (remoteFresh && status.remoteBatteryPct !== null) {
      this.remoteBatteryTimer = setTimeout(() => this.onProductBattery?.(status.robotBatteryPct, null), 10001 - remoteAge);
    }
    this.statusTimer = setTimeout(() => {
      this.clearProductBatteryTimers();
      this.onProductBattery?.(null, null);
    }, 3000);
  }

  private clearProductBatteryTimers() {
    clearTimeout(this.statusTimer);
    clearTimeout(this.remoteBatteryTimer);
  }

  private ensureLegacyAction() {
    if (this.productFirmware) throw new Error("This action requires the product firmware control flow.");
  }

  async stop(): Promise<void> {
    if (this.productFirmware) await this.sendProductRequest("control.stop");
    else await this.sendDirectionInput("none");
  }

  /**
   * Disconnect transport and cleanup pending requests/state.
   */
  disconnect(): void {
    console.info("[ProtocolClient] Disconnect requested", { pendingRequests: this.pendingRequests.size });
    this.isHandshakeDone = false;
    this.clearProductBatteryTimers();
    this.rejectAllPendingRequests("Protocol client disconnected.");
    this.transport.disconnect();
  }

  listProfiles() {
    return this.sendRequest<ProfileList>("profile_list_request", {});
  }

  registerProfile(profile: Profile) {
    return this.sendRequest<Registration>("profile_register", profile);
  }

  /* ─── Outbound Protocol Operations ────────────────────────────────── */

  /**
   * Send Protocol v1 version handshake request.
   */
  async sendHello(): Promise<HelloAckPayload> {
    return this.sendRequest<HelloAckPayload>("hello", {
      client: "elxie-web",
      clientVersion: "1.0.0",
      protocolVersion: PROTOCOL_VERSION,
    });
  }

  /**
   * Request robot device information and capabilities.
   */
  async requestDeviceInfo(): Promise<DeviceInfoPayload> {
    const info = await this.sendRequest<DeviceInfoPayload>(
      "device_info_request",
      {},
      this.productFirmware ? 2000 : 8000,
    );
    for (const sub of this.deviceInfoSubscribers) {
      try {
        sub(info);
      } catch (err) {
        console.error("[ProtocolClient] Error in deviceInfo subscriber:", err);
      }
    }
    return info;
  }

  /**
   * Send normalized input message (joystick, direction, or button).
   */
  async sendInput(payload: InputPayload): Promise<void> {
    await this.sendUncorrelatedMessage("input", payload, true);
  }

  /**
   * Convenience helper to send normalized joystick input.
   */
  async sendJoystickInput(
    direction: JoyStickDir,
    magnitude?: number,
  ): Promise<void> {
    const payload: JoystickInputPayload = {
      inputType: "joystick",
      dir: direction,
      ...(magnitude !== undefined
        ? { magnitude: Math.round(Math.max(0, Math.min(1, magnitude)) * 1000) / 1000 }
        : {}),
    };

    await this.sendInput(payload);
  }

  /**
   * Convenience helper to send normalized direction input.
   */
  async sendDirectionInput(
    direction: JoyStickDir,
  ): Promise<void> {
    const payload: DirectionInputPayload = {
      inputType: "direction",
      direction,
    };
    await this.sendInput(payload);
  }

  /**
   * Convenience helper to send normalized button input.
   */
  async sendButtonInput(
    button: "up" | "down" | "left" | "right" | "select" | "back" | "start" | "stop",
    pressed: boolean,
  ): Promise<void> {
    const payload: ButtonInputPayload = {
      inputType: "button",
      button,
      pressed,
    };
    await this.sendInput(payload);
  }

  /** Set the robot's RGB LED strip using the Protocol v1 hardware command. */
  async setLedColor(r: number, g: number, b: number): Promise<void> {
    const envelope = {
      v: PROTOCOL_VERSION,
      type: "command",
      command: "led_set",
      r: Math.round(Math.max(0, Math.min(255, r))),
      g: Math.round(Math.max(0, Math.min(255, g))),
      b: Math.round(Math.max(0, Math.min(255, b))),
    };
    this.ensureLegacyAction();
    await this.transport.write(JSON.stringify(envelope));
  }

  /** Play a short horn tone on the robot's buzzer. */
  async honk(frequency = 1200, duration = 400): Promise<void> {
    const envelope = {
      v: PROTOCOL_VERSION,
      type: "command",
      command: "honk",
      frequency: Math.max(1, Math.round(frequency)),
      duration: Math.max(1, Math.round(duration)),
    };
    this.ensureLegacyAction();
    await this.transport.write(JSON.stringify(envelope));
  }

  /**
   * Request game start on the robot.
   */
  async startGame(
    game: CanonicalGameId,
    level?: number,
  ): Promise<GameStartedPayload> {
    return this.sendCommandRequest<GameStartedPayload>("game_start", { gameId: game, level });
  }


  /**
   * Request active game abort on the robot.
   */
  async abortGame(): Promise<void> {
    const id = this.generateMessageId();
    const envelope = { v: PROTOCOL_VERSION, type: "command", command: "game_abort", id, payload: {} };
    this.ensureLegacyAction();
    await this.transport.write(JSON.stringify(envelope));
  }

  /**
   * Request sequence execution start command on the robot (Reflex Dash / Echo Memory).
   */
  async runSeq(game: CanonicalGameId, level?: number): Promise<void> {
    const id = this.generateMessageId();
    const envelope = { v: PROTOCOL_VERSION, type: "command", command: "run_seq", id, payload: { gameId: game, level } };
    this.ensureLegacyAction();
    await this.transport.write(JSON.stringify(envelope));
  }

  /**
   * Request task start on the robot (Driving Pro).
   */
  async startTask(
    game: CanonicalGameId,
    level: number,
    taskId: number,
  ): Promise<TaskStartedPayload> {
    const id = this.generateMessageId();
    const envelope = {
      v: PROTOCOL_VERSION,
      type: "command",
      command: "task_start",
      id,
      payload: { gameId: game, level, taskId },
    };
    this.ensureLegacyAction();
    await this.transport.write(JSON.stringify(envelope));
    return { gameId: game, level, taskId, durationMs: taskId === 3 ? 9000 : 7000 };
  }

  /**
   * Configure robot telemetry streaming.
   */
  async configureTelemetry(
    enabled: boolean,
    intervalMs?: number,
  ): Promise<AckPayload> {
    return this.sendRequest<AckPayload>("telemetry_config", {
      enabled,
      ...(intervalMs !== undefined ? { intervalMs } : {}),
    });
  }

  /**
   * Send acknowledgement for offline results sync stream.
   */
  async acknowledgeResultsSync(accepted: boolean): Promise<void> {
    await this.sendUncorrelatedMessage("results_sync_ack", { accepted });
  }

  /**
   * Send custom level definition payload to robot.
   */
  async sendLevelDefinition(
    levelDef: LevelDefinitionPayload,
  ): Promise<LevelDefinitionAckPayload> {
    return this.sendRequest<LevelDefinitionAckPayload>(
      "level_definition",
      levelDef,
    );
  }

  /**
   * Send protocol ping request and await pong.
   */
  async ping(): Promise<PongPayload> {
    return this.sendRequest<PongPayload>("ping", {});
  }

  /* ─── Event Subscriptions ─────────────────────────────────────────── */

  onDeviceInfo(callback: (info: DeviceInfoPayload) => void): () => void {
    this.deviceInfoSubscribers.add(callback);
    return () => this.deviceInfoSubscribers.delete(callback);
  }

  onTelemetry(callback: (telemetry: TelemetryPayload) => void): () => void {
    this.telemetrySubscribers.add(callback);
    return () => this.telemetrySubscribers.delete(callback);
  }

  onGameState(callback: (state: GameStatePayload) => void): () => void {
    this.gameStateSubscribers.add(callback);
    return () => this.gameStateSubscribers.delete(callback);
  }

  onGameResult(callback: (result: GameResultPayload) => void): () => void {
    this.gameResultSubscribers.add(callback);
    return () => this.gameResultSubscribers.delete(callback);
  }

  onGameFeedback(callback: (feedback: GameFeedbackPayload) => void): () => void {
    this.gameFeedbackSubscribers.add(callback);
    return () => this.gameFeedbackSubscribers.delete(callback);
  }

  onSignalChange(callback: (event: SignalChangeEventPayload) => void): () => void {
    this.signalChangeSubscribers.add(callback);
    return () => this.signalChangeSubscribers.delete(callback);
  }

  onConnectionChange(callback: (connected: boolean) => void): () => void {
    this.connectionSubscribers.add(callback);
    return () => this.connectionSubscribers.delete(callback);
  }

  onResultsSync(callback: (sync: ResultsSyncPayload) => void): () => void {
    this.resultsSyncSubscribers.add(callback);
    return () => this.resultsSyncSubscribers.delete(callback);
  }

  onError(callback: (error: ProtocolErrorPayload) => void): () => void {
    this.errorSubscribers.add(callback);
    return () => this.errorSubscribers.delete(callback);
  }

  onMessage(callback: (msg: AnyProtocolMessage) => void): () => void {
    this.genericMessageSubscribers.add(callback);
    return () => this.genericMessageSubscribers.delete(callback);
  }

  /* ─── Private Internal Helper Methods ────────────────────────────── */

  private generateMessageId(): string {
    this.messageCounter += 1;
    return `msg_${Date.now()}_${this.messageCounter}`;
  }

  private constructEnvelope<TType extends string, TPayload extends object>(
    type: TType,
    payload: TPayload,
    id?: string,
  ): ProtocolEnvelope<TType, TPayload> {
    return {
      v: PROTOCOL_VERSION,
      type,
      ...(id ? { id } : {}),
      ts: Date.now(),
      payload,
    };
  }

  private async sendUncorrelatedMessage<
    TType extends string,
    TPayload extends object,
  >(type: TType, payload: TPayload, includeId = false): Promise<void> {
    this.ensureLegacyAction();
    const envelope = this.constructEnvelope(type, payload, includeId ? this.generateMessageId() : undefined);
    const json = JSON.stringify(envelope);
    console.debug("[ProtocolClient] Sending message", { type, json });
    await this.transport.write(json);
    console.debug("[ProtocolClient] Message write completed", { type });
  }

  private async sendRequest<TResponsePayload>(
    type: string,
    payload: object,
    timeoutMs = 8000,
  ): Promise<TResponsePayload> {
    if (type !== "device_info_request") this.ensureLegacyAction();
    const id = this.generateMessageId();
    const envelope = this.constructEnvelope(type, payload, id);
    return this.sendCorrelatedRequest<TResponsePayload>(JSON.stringify(envelope), id, type, timeoutMs);
  }

  private async sendCommandRequest<TResponsePayload>(
    command: string,
    payload: object,
    timeoutMs = 8000,
  ): Promise<TResponsePayload> {
    this.ensureLegacyAction();
    const id = this.generateMessageId();
    const envelope = { v: PROTOCOL_VERSION, type: "command", command, id, payload };
    return this.sendCorrelatedRequest<TResponsePayload>(JSON.stringify(envelope), id, command, timeoutMs);
  }

  private async sendCorrelatedRequest<TResponsePayload>(
    json: string,
    id: string,
    operation: string,
    timeoutMs: number,
    productOperation?: string,
  ): Promise<TResponsePayload> {
    console.info("[ProtocolClient] Sending correlated request", { operation, id, timeoutMs, json });
    return new Promise<TResponsePayload>((resolve, reject) => {
      const timeoutId = setTimeout(() => {
        this.pendingRequests.delete(id);
        reject(new RequestTimeout(`Protocol v1 request timed out after ${timeoutMs}ms (operation: ${operation}, id: ${id})`));
      }, timeoutMs);

      this.pendingRequests.set(id, {
        resolve: resolve as (res: unknown) => void,
        reject,
        timeoutId,
        productOperation,
      });

      const chunkSize = productOperation || this.productFirmware ? productWriteChunkSize : undefined;
      this.transport.write(json, chunkSize).catch((err) => {
        const req = this.pendingRequests.get(id);
        if (req) {
          clearTimeout(req.timeoutId);
          this.pendingRequests.delete(id);
        }
        reject(err);
      });
    });
  }

  private setupTransportListeners(): void {
    this.unsubscribeTransportMessages = this.transport.subscribeToMessages(
      (rawMessage) => this.handleRawMessage(rawMessage),
    );

    this.unsubscribeTransportConnection =
      this.transport.subscribeToConnectionChange((connected) => {
        console.info("[ProtocolClient] Transport connection event", { connected, pendingRequests: this.pendingRequests.size });
        if (!connected) {
          this.isHandshakeDone = false;
          this.clearProductBatteryTimers();
          this.rejectAllPendingRequests("Transport connection lost.");
        }
        for (const subscriber of this.connectionSubscribers) {
          try { subscriber(connected); } catch (err) {
            console.error("[ProtocolClient] Error in connection subscriber:", err);
          }
        }
      });
  }

  private handleRawMessage(raw: string): void {
    const isTelemetry = raw.includes('"telemetry"');
    if (!isTelemetry) {
      console.info("[ProtocolClient] Incoming raw message", raw);
    }
    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
      if (typeof parsed === "object" && parsed !== null) {
        const obj = parsed as Record<string, unknown>;
        if (obj.type === "phase" || obj.game === "echo_memory" || obj.game === "echo-memory") {
          console.log("[EchoMemory BLE PARSED]", parsed);
        }
      }
    } catch (err) {
      console.warn("[ProtocolClient] Failed to parse JSON message:", raw, err);
      this.emitError("INVALID_JSON", "Failed to parse incoming JSON string.");
      return;
    }

    if (object(parsed) && (parsed.type === "res" || parsed.type === "event" || parsed.type === "stream")) {
      this.handleProductMessage(parsed);
      return;
    }

    if (!this.isValidEnvelope(parsed)) {
      console.warn("[ProtocolClient] Invalid message envelope:", parsed);
      this.emitError(
        "INVALID_SCHEMA",
        "Message envelope missing required fields (v:1, type, payload).",
      );
      return;
    }

    const message = parsed as InboundProtocolMessage;
    if (message.id && this.pendingRequests.get(message.id)?.productOperation) return;
    if (message.type !== "telemetry") {
      console.info("[ProtocolClient] Parsed protocol message", { type: message.type, id: message.id, payload: "payload" in message ? message.payload : undefined });
    }

    // Dispatch to raw generic message subscribers
    for (const sub of this.genericMessageSubscribers) {
      try {
        sub(message);
      } catch (err) {
        console.error("[ProtocolClient] Error in generic message subscriber:", err);
      }
    }

    // Resolve correlated pending request if `id` matches
    if (message.id && this.pendingRequests.has(message.id)) {
      console.info("[ProtocolClient] Matched response to pending request", { type: message.type, id: message.id });
      const pending = this.pendingRequests.get(message.id);
      if (pending) {
        clearTimeout(pending.timeoutId);
        this.pendingRequests.delete(message.id);

        if (message.type === "error") {
          const errPayload = message.payload as ProtocolErrorPayload;
          pending.reject(
            new Error(
              `Protocol error ${errPayload.code}: ${errPayload.message}`,
            ),
          );
        } else {
          pending.resolve("payload" in message ? message.payload : message);
        }
      }
    } else if (message.id) {
      console.warn("[ProtocolClient] Received response with no matching pending request", { type: message.type, id: message.id, pendingIds: [...this.pendingRequests.keys()] });
    }

    // Dispatch to specific event type handlers
    this.dispatchTypedMessage(message);
  }

  private handleProductMessage(frame: Record<string, unknown>) {
    if (frame.type === "res" && typeof frame.id === "string") {
      const pending = this.pendingRequests.get(frame.id);
      if (!pending?.productOperation) return;
      clearTimeout(pending.timeoutId);
      this.pendingRequests.delete(frame.id);
      if (!validFrame(frame, "robot", pending.productOperation)) {
        pending.reject(new Error(`ELXIE returned an invalid ${pending.productOperation} response.`));
      } else if (frame.ok === false && object(frame.error)) {
        pending.reject(new Error(`ELXIE returned ${frame.error.code} for ${pending.productOperation}.`));
      } else {
        pending.resolve(frame.data);
      }
      return;
    }

    if (this.productFirmware && frame.name === "telemetry.status" && validFrame(frame, "robot")) {
      const status = frame.data as ProductStatus;
      this.updateProductBattery(status, status.remoteBatteryAgeMs);
    }
  }

  private dispatchTypedMessage(message: InboundProtocolMessage): void {
    switch (message.type) {
      case "device_info":
        for (const sub of this.deviceInfoSubscribers) {
          try {
            sub(message.payload as DeviceInfoPayload);
          } catch (err) {
            console.error("[ProtocolClient] Error in deviceInfo subscriber:", err);
          }
        }
        break;

      case "telemetry":
        for (const sub of this.telemetrySubscribers) {
          try {
            sub(message as TelemetryPayload);
          } catch (err) {
            console.error("[ProtocolClient] Error in telemetry subscriber:", err);
          }
        }
        break;

      case "game_state":
        for (const sub of this.gameStateSubscribers) {
          try {
            sub(message.payload as GameStatePayload);
          } catch (err) {
            console.error("[ProtocolClient] Error in gameState subscriber:", err);
          }
        }
        break;

      case "response":
        if (message.response === "game_result") {
          const result = message as GameResultMessage;
          for (const sub of this.gameResultSubscribers) {
            try { sub(result); } catch (err) {
              console.error("[ProtocolClient] Error in gameResult subscriber:", err);
            }
          }
        } else if (message.response === "game_feedback") {
          const feedback = message as GameFeedbackMessage;
          for (const sub of this.gameFeedbackSubscribers) {
            try { sub(feedback); } catch (err) {
              console.error("[ProtocolClient] Error in gameFeedback subscriber:", err);
            }
          }
        }
        break;

      case "game_event":
        if ((message as SignalChangeMessage).event === "signal_change") {
          const signalEvt = message as SignalChangeMessage;
          const payload: SignalChangeEventPayload = {
            gameId: signalEvt.gameId,
            level: signalEvt.level,
            phaseIndex: signalEvt.phaseIndex,
            signal: signalEvt.signal,
            color: signalEvt.color,
            durationMs: signalEvt.durationMs,
          };
          for (const sub of this.signalChangeSubscribers) {
            try { sub(payload); } catch (err) {
              console.error("[ProtocolClient] Error in signalChange subscriber:", err);
            }
          }
        }
        break;

      case "game_result": {
        const legacy = message as LegacyGameResultMessage;
        const result: GameResultPayload = {
          gameId: legacy.payload.game,
          level: legacy.payload.level ?? 1,
          score: legacy.payload.score,
          stars: legacy.payload.stars,
          tasksCompleted: legacy.payload.tasks?.completed ?? 0,
          tasksTotal: legacy.payload.tasks
            ? legacy.payload.tasks.completed + legacy.payload.tasks.passed + legacy.payload.tasks.failed
            : 0,
          status: legacy.payload.status,
        };
        for (const sub of this.gameResultSubscribers) {
          try { sub(result); } catch (err) {
            console.error("[ProtocolClient] Error in gameResult subscriber:", err);
          }
        }
        break;
      }

      case "results_sync":
        for (const sub of this.resultsSyncSubscribers) {
          try {
            sub(message.payload as ResultsSyncPayload);
          } catch (err) {
            console.error("[ProtocolClient] Error in resultsSync subscriber:", err);
          }
        }
        break;

      case "error":
        for (const sub of this.errorSubscribers) {
          try {
            sub(message.payload as ProtocolErrorPayload);
          } catch (err) {
            console.error("[ProtocolClient] Error in error subscriber:", err);
          }
        }
        break;
    }
  }

  private isValidEnvelope(val: unknown): val is InboundProtocolMessage {
    
    if (typeof val !== "object" || val === null) return false;
    
    const obj = val as Record<string, unknown>;
    
    if (obj.v !== PROTOCOL_VERSION || typeof obj.type !== "string") return false;

    if (obj.type === "telemetry") {
      return typeof obj.timestamp === "number" && Number.isFinite(obj.timestamp) &&
        typeof obj.direction === "number" &&
        typeof obj.controller === "object" && obj.controller !== null;
    }
    
    if (obj.type === "phase") {
      return typeof obj.phase === "string";
    }
    
    if (obj.type === "response" && typeof obj.response === "string") {
      return true;
    }

    if (obj.type === "game_event") {
      return typeof obj.event === "string";
    }
    
    return typeof obj.payload === "object" && obj.payload !== null;
  }

  private emitError(code: string, message: string): void {
    const payload: ProtocolErrorPayload = { code, message };
    for (const sub of this.errorSubscribers) {
      try {
        sub(payload);
      } catch (err) {
        console.error("[ProtocolClient] Error in error subscriber:", err);
      }
    }
  }

  private rejectAllPendingRequests(reason: string): void {
    console.warn("[ProtocolClient] Rejecting pending requests", { reason, requestIds: [...this.pendingRequests.keys()] });
    for (const [id, pending] of this.pendingRequests.entries()) {
      clearTimeout(pending.timeoutId);
      pending.reject(new Error(`Request cancelled (${id}): ${reason}`));
    }
    this.pendingRequests.clear();
  }
}
