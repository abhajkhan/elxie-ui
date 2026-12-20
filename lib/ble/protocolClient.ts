"use client";
import { FreeRide } from "./freeRide";
import { CompanionAuthorizationUnavailable, helloDevice, ProductHelloTimeout, requiresCompanionAuthorization } from "./deviceState";
import { object } from "./product";
import { ProductChannel } from "./productChannel";
import type { Profile, ProfileList, Registration } from "../robot/RobotLink";

import { BleTransport, type VmChannel } from "./transport";
import {
  PROTOCOL_VERSION,
  type AckPayload,
  type AnyProtocolMessage,
  type ButtonInputPayload,
  type DeviceInfoPayload,
  type DirectionInputPayload,
  type HelloAckPayload,
  type InputPayload,
  type InboundProtocolMessage,
  type JoystickInputPayload,
  type PongPayload,
  type ProtocolEnvelope,
  type ProtocolErrorPayload,
  type TelemetryPayload,
  type JoyStickDir,
} from "@/types/protocol";

type RequestResolver = {
  resolve: (response: unknown) => void;
  reject: (error: Error) => void;
  timeoutId: ReturnType<typeof setTimeout>;
};

const identityWriteChunkSize = 20;

export class ProtocolClient {
  private transport: BleTransport;
  private messageCounter = 0;
  private isHandshakeDone = false;
  private productFirmware = false;
  private readonly product: ProductChannel;
  readonly ride: FreeRide;

  get usesProductProtocol() { return this.productFirmware; }
  private pendingRequests = new Map<string, RequestResolver>();

  private deviceInfoSubscribers = new Set<(info: DeviceInfoPayload) => void>();
  private telemetrySubscribers = new Set<(telemetry: TelemetryPayload) => void>();
  private connectionSubscribers = new Set<(connected: boolean) => void>();
  private errorSubscribers = new Set<(error: ProtocolErrorPayload) => void>();
  private genericMessageSubscribers = new Set<(msg: AnyProtocolMessage) => void>();

  private unsubscribeTransportMessages: (() => void) | null = null;
  private unsubscribeTransportConnection: (() => void) | null = null;

  constructor(transport?: BleTransport) {
    this.transport = transport ?? new BleTransport();
    // Use one characteristic write per drive frame to reduce steering latency.
    this.product = new ProductChannel((line, current, urgent) => this.transport.write(line, undefined, current, urgent));
    this.ride = new FreeRide(
      this.product,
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

  private async negotiateProduct() {
    this.product.open();
    try {
      const hello = await helloDevice(this.product);
      if (requiresCompanionAuthorization(hello)) {
        throw new CompanionAuthorizationUnavailable();
      }
      await this.ride.connect(hello.capabilities);
      return hello;
    } catch (error) {
      this.product.close();
      this.ride.disconnect();
      if (error instanceof ProductHelloTimeout && this.isConnected()) return null;
      throw error;
    }
  }

  private ensureLegacyAction() {
    if (this.productFirmware) throw new Error("This action requires the product firmware control flow.");
  }

  async stop(): Promise<void> {
    if (this.productFirmware) await this.ride.stop();
    else await this.sendDirectionInput("none");
  }

  /**
   * Disconnect transport and cleanup pending requests/state.
   */
  disconnect(): void {
    console.info("[ProtocolClient] Disconnect requested", { pendingRequests: this.pendingRequests.size });
    this.isHandshakeDone = false;
    this.product.close();
    this.ride.disconnect();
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
    if (this.productFirmware) return this.ride.feedback("feedback.setLedColor", { r, g, b });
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
    if (this.productFirmware) return this.ride.feedback("feedback.honk", { durationMs: duration });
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

  onConnectionChange(callback: (connected: boolean) => void): () => void {
    this.connectionSubscribers.add(callback);
    return () => this.connectionSubscribers.delete(callback);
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

      const chunkSize = this.productFirmware ? identityWriteChunkSize : undefined;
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
          this.product.close();
          this.ride.disconnect();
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
    try {
      parsed = JSON.parse(raw);
    } catch {
      this.emitError("INVALID_JSON", "Failed to parse incoming JSON string.");
      return;
    }

    if (object(parsed) && (parsed.type === "res" || parsed.type === "event" || parsed.type === "stream")) {
      this.product.receive(parsed);
      return;
    }

    if (!this.isValidEnvelope(parsed)) {
      this.emitError(
        "INVALID_SCHEMA",
        "Message envelope missing required fields (v:1, type, payload).",
      );
      return;
    }

    const message = parsed as InboundProtocolMessage;
    if (message.id && this.product.expectsResponse(message.id)) return;
    if (message.type !== "telemetry") {
      console.info("[ProtocolClient] Parsed protocol message", { type: message.type, id: message.id });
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
    
    switch (obj.type) {
      case "device_info":
      case "hello_ack":
      case "ack":
      case "error":
      case "pong":
      case "profile_list":
      case "profile_registered":
      case "card_event":
      case "robot_status":
        return object(obj.payload);
      default:
        return false;
    }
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
