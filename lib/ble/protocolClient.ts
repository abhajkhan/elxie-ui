"use client";
import { FreeRide } from "./freeRide";
import { object } from "./product";
import type { Profile, ProfileList, Registration } from "../robot/RobotLink";

import { BleTransport, type VmChannel } from "./transport";
import {
  PROTOCOL_VERSION,
  type AnyProtocolMessage,
  type DeviceInfoPayload,
  type GameResultPayload,
  type GameStatePayload,
  type InboundProtocolMessage,
  type ProtocolEnvelope,
  type GameResultMessage,
  type GameFeedbackMessage,
  type GameFeedbackPayload,
  type LegacyGameResultMessage,
  type ProtocolErrorPayload,
  type ResultsSyncPayload,
  type TelemetryPayload,
  type SignalChangeEventPayload,
  type SignalChangeMessage,
} from "@/types/protocol";

type RequestResolver = {
  resolve: (response: unknown) => void;
  reject: (error: Error) => void;
  timeoutId: ReturnType<typeof setTimeout>;
};

export class ProtocolClient {
  readonly ride: FreeRide;
  private transport: BleTransport;
  private messageCounter = 0;
  private isHandshakeDone = false;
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
    this.ride = new FreeRide(
      (line, current, urgent) => this.transport.write(line, current, urgent),
      process.env.NODE_ENV === "development" && process.env.NEXT_PUBLIC_ELXIE_FREE_RIDE === "true",
    );
    this.setupTransportListeners();
  }

  /**
   * Returns true if connected to the BLE transport and handshake is complete.
   */
  isConnected(): boolean {
    return this.transport.isConnected();
  }

  /**
   * Returns true if version handshake (device.hello) has successfully completed.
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
    try {
      await this.transport.connect(deviceName);
      const hello = await this.ride.connect();
      this.isHandshakeDone = true;
      // Identity is still a legacy request until P3. A product-only device
      // can show live state without being eligible for family registration.
      const info = await this.requestDeviceInfo().catch(() => null);
      if (!this.isHandshakeComplete()) throw new Error("ELXIE disconnected");
      return info && { ...info, firmware: hello.firmware };
    } catch (error) {
      console.error("[ProtocolClient] Connect/handshake failed", error);
      this.disconnect();
      throw error;
    }
  }

  /**
   * Disconnect transport and cleanup pending requests/state.
   */
  disconnect(): void {
    console.info("[ProtocolClient] Disconnect requested", { pendingRequests: this.pendingRequests.size });
    this.ride.disconnect();
    this.isHandshakeDone = false;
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
   * Request robot device information and capabilities.
   */
  async requestDeviceInfo(): Promise<DeviceInfoPayload> {
    return this.sendRequest<DeviceInfoPayload>("device_info_request", {}, 2000);
  }

  async setLedColor(r: number, g: number, b: number) {
    await this.ride.feedback("feedback.setLedColor", { r, g, b });
  }

  async honk(durationMs?: number) {
    await this.ride.feedback("feedback.honk", durationMs === undefined ? {} : { durationMs });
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

  private async sendRequest<TResponsePayload>(
    type: string,
    payload: object,
    timeoutMs = 8000,
  ): Promise<TResponsePayload> {
    const id = this.generateMessageId();
    const envelope = this.constructEnvelope(type, payload, id);
    return this.sendCorrelatedRequest<TResponsePayload>(JSON.stringify(envelope), id, type, timeoutMs);
  }

  private async sendCorrelatedRequest<TResponsePayload>(
    json: string,
    id: string,
    operation: string,
    timeoutMs: number,
  ): Promise<TResponsePayload> {
    console.info("[ProtocolClient] Sending correlated request", { operation, id, timeoutMs, json });
    return new Promise<TResponsePayload>((resolve, reject) => {
      const timeoutId = setTimeout(() => {
        this.pendingRequests.delete(id);
        reject(new Error(`Protocol v1 request timed out after ${timeoutMs}ms (operation: ${operation}, id: ${id})`));
      }, timeoutMs);

      this.pendingRequests.set(id, {
        resolve: resolve as (res: unknown) => void,
        reject,
        timeoutId,
      });

      this.transport.write(json).catch((err) => {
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
          this.ride.disconnect();
          this.isHandshakeDone = false;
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
    let parsed: unknown;
    try { parsed = JSON.parse(raw); }
    catch {
      this.emitError("INVALID_JSON", "Failed to parse incoming JSON string.");
      return;
    }
    if (!object(parsed)) return;
    if (parsed.type === "res" || parsed.type === "event" || parsed.type === "stream") {
      this.ride.receive(parsed);
      return;
    }
    // Do not accept obsolete telemetry, game results or input on a P2 link.
    if (!["device_info", "error", "profile_list", "profile_registered", "card_event", "robot_status"].includes(String(parsed.type))) return;
    if (parsed.type === "device_info") {
      const info = parsed.payload;
      if (!object(info) || typeof info.deviceId !== "string" || !info.deviceId ||
          typeof info.name !== "string" || typeof info.model !== "string" ||
          typeof info.firmware !== "string" || info.protocolVersion !== 1) return;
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
