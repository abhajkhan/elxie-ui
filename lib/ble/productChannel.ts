import { encode, object, validFrame } from "./product";

type Write = (line: string, current: () => boolean, urgent: boolean) => Promise<void>;
type Payload = Record<string, unknown>;
type Listener = (data: Payload) => void;
type Pending = {
  name: string;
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

export class ProductResponseError extends Error {
  constructor(readonly code: string, readonly retryable: boolean) { super(code); }
}

export class ProductChannel {
  private active = false;
  private counter = 0;
  private readonly pending = new Map<string, Pending>();
  private readonly listeners = new Map<string, Set<Listener>>();

  constructor(private readonly write: Write) {}

  open() { this.active = true; }

  close() {
    this.active = false;
    for (const item of this.pending.values()) {
      clearTimeout(item.timer);
      item.reject(new Error("ELXIE disconnected"));
    }
    this.pending.clear();
  }

  expectsResponse(id: string) { return this.pending.has(id); }

  hasPending(name: string) {
    return [...this.pending.values()].some(item => item.name === name);
  }

  async request<T = Payload>(name: string, data = {}, options: RequestOptions = {}): Promise<T> {
    if (!this.active) throw new Error("ELXIE disconnected");
    const id = "p" + ++this.counter;
    const line = encode(name, data, id);
    return new Promise<T>((resolve, reject) => {
      const fail = (error: unknown) => this.take(id)?.reject(error);
      const timer = setTimeout(() => fail(options.timeoutError?.() ?? new Error(`${name} timed out`)), options.timeoutMs ?? 4000);
      this.pending.set(id, { name, timer, resolve: resolve as Pending["resolve"], reject });
      const current = () => this.pending.has(id) && (options.current?.() ?? true);
      try {
        this.write(line, current, options.urgent ?? false).catch(fail);
      } catch (error) {
        fail(error);
      }
    });
  }

  async sendStream(name: string, data: object, current: () => boolean) {
    if (!this.active) throw new Error("ELXIE disconnected");
    await this.write(encode(name, data), () => this.active && current(), false);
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

  receive(frame: Payload): void {
    if (!this.active) return;
    if (frame.type === "res") {
      const request = typeof frame.id === "string" ? this.take(frame.id) : undefined;
      if (!request) return;
      if (!validFrame(frame, "robot", request.name)) {
        request.reject(new Error(`Invalid ELXIE response for ${request.name}`));
      } else if (frame.ok === false && object(frame.error)) {
        request.reject(new ProductResponseError(String(frame.error.code), frame.error.retryable === true));
      } else {
        request.resolve(frame.data as Payload);
      }
      return;
    }

    if (!validFrame(frame, "robot") || typeof frame.name !== "string") return;
    for (const listener of this.listeners.get(frame.name) ?? []) {
      listener(frame.data as Payload);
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
