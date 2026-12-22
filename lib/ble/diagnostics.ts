type Details = {
  connectionId?: number;
  stage?: string;
  operation?: string;
  requestId?: string;
  code?: string;
  browserError?: string;
  elapsedMs?: number;
  rxNotifications?: number;
  rxBytes?: number;
  rxLines?: number;
  major?: number;
  minor?: number;
  retryable?: boolean;
};

// Log protocol metadata only. Keep high-rate streams and payloads out of the console.
export function logBle(level: "debug" | "info" | "warn", event: string, details: Details = {}) {
  if (level === "debug" && process.env.NODE_ENV !== "development" && process.env.NEXT_PUBLIC_ELXIE_BLE_DEBUG !== "true") return;
  console[level](`[ELXIE BLE] ${event}`, details);
}

const rawEnabled = process.env.NODE_ENV === "development" || process.env.NEXT_PUBLIC_ELXIE_BLE_DEBUG === "true";

/** Full wire frames (child names, profile ids). Debug builds only; never enable in production. */
export function logRaw(direction: "TX" | "RX", line: string) {
  if (rawEnabled) console.debug(`[ELXIE ${direction}]`, line);
}
