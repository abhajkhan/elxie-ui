import type { Profile, ProfileList, Registration } from "@/lib/robot/RobotLink";
/**
 * Protocol v1 Type Definitions for Elxie Robot System
 * Source of Truth: docs/firmware/Communication_JSON_Contract.md & docs/firmware/New Architecture and System Design.md
 */

export const PROTOCOL_VERSION = 1;

export type CanonicalGameId =
  | "color_quest"
  | "echo_memory"
  | "reflex_dash"
  | "driving_pro"
  | "inverted_drive";

/* ─── Envelope Definition ────────────────────────────────────────── */

export type ProtocolEnvelope<TType extends string, TPayload extends object> = {
  v: typeof PROTOCOL_VERSION;
  type: TType;
  id?: string;
  ts?: number;
  payload: TPayload;
};

export type CommandEnvelope<TCommand extends string, TPayload extends object> = {
  v: typeof PROTOCOL_VERSION;
  type: "command";
  command: TCommand;
  id: string;
  payload: TPayload;
};

export type ResponseEnvelope<TResponse extends string, TPayload extends object> = {
  v: typeof PROTOCOL_VERSION;
  type: "response";
  response: TResponse;
  id?: string;
  payload: TPayload;
};

/* ─── Normalized Input Model ─────────────────────────────────────── */

export type JoyStickDir = "up" | "down" | "left" | "right" | "none";

export type JoystickInputPayload = {
  inputType: "joystick";
  dir: JoyStickDir;
  magnitude?: number; // 0.0 ... 1.0; omitted for game region input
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

export type GameStartPayload = {
  gameId: CanonicalGameId;
  level?: number;
};
export type GameStartMessage = CommandEnvelope<"game_start", GameStartPayload>;

export type GameAbortPayload = Record<string, never>;
export type GameAbortMessage = CommandEnvelope<"game_abort", GameAbortPayload>;

export type RunSeqPayload = {
  gameId: CanonicalGameId;
  level?: number;
};
export type RunSeqMessage = CommandEnvelope<"run_seq", RunSeqPayload>;

export type TelemetryConfigPayload = {
  enabled: boolean;
  intervalMs?: number;
};
export type TelemetryConfigMessage = ProtocolEnvelope<
  "telemetry_config",
  TelemetryConfigPayload
>;

export type LevelTaskDefinition = {
  id: number;
  type: string;
  durationMs?: number;
  minimumTurns?: number;
  minimumLeftTurns?: number;
  minimumRightTurns?: number;
  [key: string]: unknown;
};

export type LevelDefinitionPayload = {
  game: CanonicalGameId;
  level: number;
  version: number;
  difficulty?: "easy" | "medium" | "hard";
  tasks?: LevelTaskDefinition[];
};
export type LevelDefinitionMessage = ProtocolEnvelope<
  "level_definition",
  LevelDefinitionPayload
>;

export type ResultsSyncAckPayload = {
  accepted: boolean;
};
export type ResultsSyncAckMessage = ProtocolEnvelope<
  "results_sync_ack",
  ResultsSyncAckPayload
>;

export type PingPayload = Record<string, never>;
export type PingMessage = ProtocolEnvelope<"ping", PingPayload>;

export type OutboundProtocolMessage =
  | ProtocolEnvelope<"profile_list_request", Record<string, never>>
  | ProtocolEnvelope<"profile_register", Profile>
  | HelloMessage
  | DeviceInfoRequestMessage
  | InputMessage
  | GameStartMessage
  | GameAbortMessage
  | RunSeqMessage
  | TelemetryConfigMessage
  | LevelDefinitionMessage
  | ResultsSyncAckMessage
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
  games: CanonicalGameId[];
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

export type GameStartedPayload = {
  gameId: CanonicalGameId;
  level?: number;
  status: "running" | "started" | string;
  mapping?: {
    go: string[];
    stop: string[];
  };
  targets?: {
    safeDriveTargetSec: number;
    minTotalTurns: number;
    minLeftTurns: number;
    minRightTurns: number;
  };
};
export type GameStartedMessage = ResponseEnvelope<"game_started", GameStartedPayload>;

export type SignalChangeEventPayload = {
  gameId: CanonicalGameId;
  level: number;
  phaseIndex: number;
  signal: "GO" | "STOP" | string;
  color: string;
  durationMs: number;
};

export type SignalChangeMessage = {
  v: typeof PROTOCOL_VERSION;
  type: "game_event";
  event: "signal_change";
  id?: string;
} & SignalChangeEventPayload;

export type GameStatus =
  | "selected"
  | "ready"
  | "running"
  | "passed"
  | "failed"
  | "completed"
  | "aborted";

export type GameStatePayload = {
  game: CanonicalGameId;
  level?: number;
  task?: number;
  status: GameStatus;
};
export type GameStateMessage = ProtocolEnvelope<"game_state", GameStatePayload>;

export type TaskSummary = {
  completed: number;
  passed: number;
  failed: number;
};

export type GameResultPayload = {
  gameId: CanonicalGameId;
  level: number;
  score: number;
  stars: 0 | 1 | 2 | 3;
  tasksCompleted: number;
  tasksTotal: number;
  status?: "completed" | "aborted" | "failed" | string;
};
export type GameResultMessage = {
  v: typeof PROTOCOL_VERSION;
  type: "response";
  response: "game_result";
  id?: string;
} & GameResultPayload;

export type GameFeedbackPayload = {
  gameId: CanonicalGameId;
  level: number;
  taskId: number;
  correct: boolean;
  correctCount: number;
};
export type GameFeedbackMessage = {
  v: typeof PROTOCOL_VERSION;
  type: "response";
  response: "game_feedback";
  id?: string;
} & GameFeedbackPayload;

/** Compatibility type for older firmware that wraps game results in a payload. */
export type LegacyGameResultMessage = ProtocolEnvelope<"game_result", {
  game: CanonicalGameId;
  level?: number;
  score: number;
  stars: 0 | 1 | 2 | 3;
  status?: "completed" | "aborted" | "failed" | string;
  tasks?: TaskSummary;
}>;

export type SingleResultItem = {
  game: CanonicalGameId;
  level: number;
  score: number;
  stars: 0 | 1 | 2 | 3;
  timestamp: number;
};

export type ResultsSyncPayload = {
  results: SingleResultItem[];
};
export type ResultsSyncMessage = ProtocolEnvelope<"results_sync", ResultsSyncPayload>;

export type TelemetryPayload = {
  timestamp: number;
  /** Optional compatibility fields used by older firmware. */
  state?: "GAME" | "RC" | "IDLE" | string;
  game?: CanonicalGameId | null;
  level?: number;
  task?: number;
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
  touch?: {
    event: "none" | "touched";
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

export type LevelDefinitionAckPayload = {
  accepted: boolean;
  game: CanonicalGameId;
  level: number;
  version: number;
};
export type LevelDefinitionAckMessage = ProtocolEnvelope<
  "level_definition_ack",
  LevelDefinitionAckPayload
>;

export type PongPayload = Record<string, never>;
export type PongMessage = ProtocolEnvelope<"pong", PongPayload>;

export type TaskStartPayload = {
  gameId: CanonicalGameId;
  level: number;
  taskId: number;
};
export type TaskStartMessage = CommandEnvelope<"task_start", TaskStartPayload>;

export type TaskStartedPayload = {
  gameId: CanonicalGameId;
  level: number;
  taskId: number;
  durationMs: number;
};
export type TaskStartedMessage = ResponseEnvelope<"task_started", TaskStartedPayload>;

export type TaskResultPayload = {
  status: "passed" | "failed" | string;
  score: number;
  stars: number;
};
export type TaskResultMessage = {
  v: typeof PROTOCOL_VERSION;
  type: "response";
  response: "task_result";
  id?: string;
  gameId: CanonicalGameId;
  level: number;
  taskId: number;
  payload: TaskResultPayload;
};

export type GameOverPayload = {
  tasksCompleted: number;
  tasksTotal: number;
  score: number;
  stars: number;
};
export type GameOverMessage = {
  v: typeof PROTOCOL_VERSION;
  type: "response";
  response: "game_over";
  id?: string;
  gameId: CanonicalGameId;
  level: number;
  reason: "collision" | "task_failed" | string;
  payload: GameOverPayload;
};

export type InboundProtocolMessage =
  | ProtocolEnvelope<"profile_list", ProfileList>
  | ProtocolEnvelope<"profile_registered", Registration>
  | ProtocolEnvelope<"card_event", { kind: string; cardId: string }>
  | ProtocolEnvelope<"robot_status", { activeCardId: string | null }>
  | HelloAckMessage
  | DeviceInfoMessage
  | AckMessage
  | ErrorMessage
  | GameStartedMessage
  | TaskStartedMessage
  | TaskResultMessage
  | GameOverMessage
  | GameStateMessage
  | GameResultMessage
  | GameFeedbackMessage
  | LegacyGameResultMessage
  | SignalChangeMessage
  | ResultsSyncMessage
  | TelemetryMessage
  | LevelDefinitionAckMessage
  | PongMessage;

export type AnyProtocolMessage = OutboundProtocolMessage | InboundProtocolMessage;
