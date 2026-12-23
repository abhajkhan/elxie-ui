import type { Profile, ProfileList, Registration } from "@/lib/robot/RobotLink";
/**
 * Compatibility types for legacy device identity, profiles, telemetry and control.
 * Namespaced product messages use the firmware-owned contract bundle.
 */

export const PROTOCOL_VERSION = 1;

/* ─── Envelope Definition ────────────────────────────────────────── */

export type ProtocolEnvelope<TType extends string, TPayload extends object> = {
  v: typeof PROTOCOL_VERSION;
  type: TType;
  id?: string;
  ts?: number;
  payload: TPayload;
};

/* ─── Normalized Input Model ─────────────────────────────────────── */

export type JoyStickDir = "up" | "down" | "left" | "right" | "none";

export type JoystickInputPayload = {
  inputType: "joystick";
  dir: JoyStickDir;
  magnitude?: number; // 0.0 ... 1.0
};

export type DirectionInputPayload = {
  inputType: "direction";
  direction: JoyStickDir;
};

export type ButtonInputPayload = {
  inputType: "button";
  button: "up" | "down" | "left" | "right" | "select" | "back" | "start" | "stop";
  pressed: boolean;
};

export type InputPayload =
  | JoystickInputPayload
  | DirectionInputPayload
  | ButtonInputPayload;

/* ─── Outbound Messages (Mobile -> Robot) ───────────────────────── */

export type HelloPayload = {
  client: string;
  clientVersion: string;
  protocolVersion: number;
};
export type HelloMessage = ProtocolEnvelope<"hello", HelloPayload>;

export type DeviceInfoRequestPayload = Record<string, never>;
export type DeviceInfoRequestMessage = ProtocolEnvelope<
  "device_info_request",
  DeviceInfoRequestPayload
>;

export type InputMessage = ProtocolEnvelope<"input", InputPayload>;

export type TelemetryConfigPayload = {
  enabled: boolean;
  intervalMs?: number;
};
export type TelemetryConfigMessage = ProtocolEnvelope<
  "telemetry_config",
  TelemetryConfigPayload
>;

export type PingPayload = Record<string, never>;
export type PingMessage = ProtocolEnvelope<"ping", PingPayload>;

export type OutboundProtocolMessage =
  | ProtocolEnvelope<"profile_list_request", Record<string, never>>
  | ProtocolEnvelope<"profile_register", Profile>
  | HelloMessage
  | DeviceInfoRequestMessage
  | InputMessage
  | TelemetryConfigMessage
  | PingMessage;

/* ─── Inbound Messages (Robot -> Mobile) ────────────────────────── */

export type HelloAckPayload = {
  device: string;
  protocolVersion: number;
  accepted: boolean;
};
export type HelloAckMessage = ProtocolEnvelope<"hello_ack", HelloAckPayload>;

export type DeviceCapabilities = {
  profiles?: boolean;
  ble: boolean;
  espNow: boolean;
  oled: boolean;
  led: boolean;
  sensors: boolean;
};

export type DeviceInfoPayload = {
  deviceId: string;
  name: string;
  model: string;
  firmware: string;
  protocolVersion: number;
  capabilities?: DeviceCapabilities;
};
export type DeviceInfoMessage = ProtocolEnvelope<"device_info", DeviceInfoPayload>;

export type AckPayload = {
  accepted: boolean;
};
export type AckMessage = ProtocolEnvelope<"ack", AckPayload>;

export type ProtocolErrorCode =
  | "INVALID_JSON"
  | "INVALID_SCHEMA"
  | "UNSUPPORTED_VERSION"
  | "UNKNOWN_MESSAGE_TYPE"
  | "MISSING_FIELD"
  | "INVALID_FIELD"
  | "INVALID_VALUE"
  | "NOT_ALLOWED_IN_STATE"
  | "NOT_ACTIVE_CONTROLLER"
  | "GAME_NOT_IMPLEMENTED"
  | "GAME_NOT_ACTIVE"
  | "LEVEL_NOT_FOUND"
  | "CONTENT_INVALID"
  | "CONTENT_VERSION_CONFLICT"
  | "COMMAND_REJECTED"
  | "TIMEOUT"
  | "INTERNAL_ERROR";

export type ProtocolErrorPayload = {
  code: ProtocolErrorCode | string;
  message: string;
};
export type ErrorMessage = ProtocolEnvelope<"error", ProtocolErrorPayload>;

export type TelemetryPayload = {
  timestamp: number;
  /** Optional compatibility fields used by older firmware. */
  state?: "GAME" | "RC" | "IDLE" | string;
  direction: number;
  distance: {
    front: number | null;
  };
  obstacle: {
    frontLeft: boolean;
    frontRight: boolean;
    rearLeft: boolean;
    rearRight: boolean;
  };
  motion: {
    sudden: boolean;
  };
  pit: {
    detected: boolean;
  };
  battery: {
    robot: number;
    robotV?: number;
    /** Missing = remote not reporting (off, out of range or not paired). */
    remote?: number;
    remoteV?: number;
  };
  controller: {
    active: "mobile" | "remote" | "none" | string;
    bleConnected: boolean;
    remoteConnected: boolean;
  };
};
export type TelemetryMessage = {
  v: typeof PROTOCOL_VERSION;
  type: "telemetry";
  id?: string;
} & TelemetryPayload;

export type PongPayload = Record<string, never>;
export type PongMessage = ProtocolEnvelope<"pong", PongPayload>;

export type InboundProtocolMessage =
  | ProtocolEnvelope<"profile_list", ProfileList>
  | ProtocolEnvelope<"profile_registered", Registration>
  | ProtocolEnvelope<"card_event", { kind: string; cardId: string }>
  | ProtocolEnvelope<"robot_status", { activeCardId: string | null }>
  | HelloAckMessage
  | DeviceInfoMessage
  | AckMessage
  | ErrorMessage
  | TelemetryMessage
  | PongMessage;

export type AnyProtocolMessage = OutboundProtocolMessage | InboundProtocolMessage;
