import { encode, fitsFrame, object, validFrame } from "./product";
import { BleError, bleErrorCode, ProductResponseError } from "./errors";
import { logBle, logRaw } from "./diagnostics";

type Write = (line: string, current: () => boolean, urgent: boolean) => Promise<void>;
type Payload = Record<string, unknown>;
type Listener = (data: Payload) => void;
type Pending = {
  name: string;
  startedAt: number;
  timer: ReturnType<typeof setTimeout>;
  resolve: (data: Payload) => void;
  reject: (reason: unknown) => void;
};
type RequestOptions = {
  current?: () => boolean;
  urgent?: boolean;
  timeoutMs?: number;
  timeoutError?: () => Error;
};
type IncomingLine =
  | { kind: "product" }
  | { kind: "invalid"; code: "INVALID_JSON" | "INVALID_SCHEMA" | "FRAME_TOO_LARGE" };

const robotTypes = new Set(["res", "event", "stream"]);

export class ProductChannel {
  private active = false;
  private connectionEpoch = 0;
  private counter = 0;
  private readonly pending = new Map<string, Pending>();
  private readonly listeners = new Map<string, Set<Listener>>();

  constructor(private readonly write: Write) {}

  open() { this.active = true; }

  close() {
    this.active = false;
    this.connectionEpoch++;
    for (const item of this.pending.values()) {
      clearTimeout(item.timer);
      item.reject(new BleError("DISCONNECTED", "ELXIE disconnected"));
    }
    this.pending.clear();
  }

  hasPending(name: string) {
    return [...this.pending.values()].some(item => item.name === name);
  }

  async request<T = Payload>(name: string, data = {}, options: RequestOptions = {}): Promise<T> {
    if (!this.active) throw new BleError("DISCONNECTED", "ELXIE disconnected");
    const id = "p" + ++this.counter;
    const line = encode(name, data, id);
    return new Promise<T>((resolve, reject) => {
      const fail = (error: unknown) => {
        const request = this.take(id);
        if (!request) return;
        logBle("debug", "request.failed", { operation: name, requestId: id, code: bleErrorCode(error) });
        request.reject(error);
      };
      const timer = setTimeout(() => fail(options.timeoutError?.() ??
        new BleError("REQUEST_TIMEOUT", `${name} timed out`)), options.timeoutMs ?? 4000);
      const startedAt = performance.now();
      this.pending.set(id, { name, timer, startedAt, resolve: resolve as Pending["resolve"], reject });
      logBle("debug", "request.sent", { operation: name, requestId: id });
      logRaw("TX", line);
      const current = () => this.pending.has(id) && (options.current?.() ?? true);
      const writeFailed = (error: unknown) => fail(bleErrorCode(error) === "UNEXPECTED"
        ? new BleError("WRITE_FAILED", `Could not write ${name}`) : error);
      try {
        this.write(line, current, options.urgent ?? false).then(() => {
          if (name === "device.hello") {
            logBle("debug", "request.write_complete", {
              operation: name, requestId: id, elapsedMs: Math.round(performance.now() - startedAt),
            });
          }
        }, writeFailed);
      } catch (error) {
        writeFailed(error);
      }
    });
  }

  async sendStream(name: string, data: object, current: () => boolean) {
    if (!this.active) throw new BleError("DISCONNECTED", "ELXIE disconnected");
    const epoch = this.connectionEpoch;
    const line = encode(name, data);
    logRaw("TX", line);
    await this.write(line, () => this.active && this.connectionEpoch === epoch && current(), false);
  }

  subscribe<T = Payload>(name: string, callback: (data: T) => void) {
    const listeners = this.listeners.get(name) ?? new Set<Listener>();
    const listener = callback as Listener;
    listeners.add(listener);
    this.listeners.set(name, listeners);
    return () => {
      listeners.delete(listener);
      if (!listeners.size) this.listeners.delete(name);
    };
  }

  receiveLine(line: string): IncomingLine {
    logRaw("RX", line);
    if (!fitsFrame(line)) return this.rejectLine("FRAME_TOO_LARGE");
    let frame: unknown;
    try {
      frame = JSON.parse(line);
    } catch {
      return this.rejectLine("INVALID_JSON");
    }
    if (!object(frame) || typeof frame.type !== "string" || !robotTypes.has(frame.type)) {
      return this.rejectLine("INVALID_SCHEMA");
    }
    this.receiveFrame(frame);
    return { kind: "product" };
  }

  private rejectLine(code: "INVALID_JSON" | "INVALID_SCHEMA" | "FRAME_TOO_LARGE"): IncomingLine {
    logBle("debug", "frame.rejected", { code });
    return { kind: "invalid", code };
  }

  private receiveFrame(frame: Payload): void {
    if (!this.active) return;
    if (frame.type === "res") {
      const request = typeof frame.id === "string" ? this.take(frame.id) : undefined;
      if (!request) {
        if (this.hasPending("device.hello")) logBle("debug", "response.unmatched", { operation: "device.hello" });
        return;
      }
      const details = { operation: request.name, requestId: frame.id as string,
        elapsedMs: Math.round(performance.now() - request.startedAt) };
      if (!validFrame(frame, "robot", request.name)) {
        logBle("debug", "response.rejected", { ...details, code: "INVALID_RESPONSE" });
        request.reject(new BleError("INVALID_RESPONSE", `Invalid ELXIE response for ${request.name}`));
      } else if (frame.ok === false && object(frame.error)) {
        const error = new ProductResponseError(String(frame.error.code), frame.error.retryable === true);
        logBle("debug", "response.error", { ...details, code: error.code, retryable: error.retryable });
        request.reject(error);
      } else {
        logBle("debug", "response.ok", details);
        request.resolve(frame.data as Payload);
      }
      return;
    }

    if (!validFrame(frame, "robot") || typeof frame.name !== "string") {
      this.rejectLine("INVALID_SCHEMA");
      return;
    }
    for (const listener of this.listeners.get(frame.name) ?? []) {
      try { listener(frame.data as Payload); }
      catch (error) {
        logBle("warn", "product.listener_failed", { code: bleErrorCode(error) });
      }
    }
  }

  private take(id: string) {
    const item = this.pending.get(id);
    if (item) {
      clearTimeout(item.timer);
      this.pending.delete(id);
    }
    return item;
  }
}
