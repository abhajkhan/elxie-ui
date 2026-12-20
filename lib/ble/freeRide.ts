import { encode, object, validFrame } from "./product";

type Owner = "none" | "remote" | "app";
type Activity = "idle" | "freeRide" | "game" | "blocks" | "pairing";
type Battery = { robotBatteryPct: number | null; remoteBatteryPct: number | null; remoteConnected: boolean | null };
type State = Battery & { activity: Activity; owner: Owner };
type Session = { sessionId: string; leaseMs: number; sessionIdleMs: number };
type Sample = { seq: number; uptimeMs: number };
type Sensors = Sample & {
  distanceMm: number | null; distanceValid: boolean; headingDeg: number | null; headingValid: boolean;
  obstacleFrontLeft: boolean; obstacleFrontRight: boolean; suddenMotion: boolean;
  motionValid: boolean; touchActive: boolean; sampleAgeMs: number;
};

export type RideState = State & {
  capabilities: string[]; sensors: Sensors | null; stale: boolean;
  enabled: boolean; driving: boolean; busy: boolean; reset: number; error: string | null;
};
const unavailable = { robotBatteryPct: null, remoteBatteryPct: null, remoteConnected: null };
export const initialRide: RideState = {
  ...unavailable, activity: "idle", owner: "none", capabilities: [], sensors: null,
  stale: false, enabled: false, driving: false, busy: false, reset: 0, error: null,
};

type Pending = {
  name: string; resolve: (data: unknown) => void; reject: (error: Error) => void;
  timer: ReturnType<typeof setTimeout>;
};
type Write = (line: string, current: () => boolean, urgent: boolean) => Promise<void>;
const SENSOR_TTL = 600; // Three missed 5 Hz periods.
const STATUS_TTL = 3000;

export class ProductHelloTimeout extends Error {}

export class FreeRide {
  private pending = new Map<string, Pending>();
  private counter = 0;
  private state = initialRide;
  private samples = new Map<string, Sample>();
  private statusTimer?: ReturnType<typeof setTimeout>;
  private remoteTimer?: ReturnType<typeof setTimeout>;
  private sensorTimer?: ReturnType<typeof setTimeout>;
  private pulse?: ReturnType<typeof setTimeout>;
  private session?: Session;
  private generation = 0;
  private sequence = 0;
  private vector = { x: 0, y: 0 };
  private neutralPending = false;
  private gestureMoved = false;
  private lastSent = 0;
  private writing = false;
  private latestColor?: object;
  private sendingColor = false;
  private connected = false;
  private paused = false;
  onChange: (state: RideState) => void = () => {};

  constructor(private write: Write, private allowControl: boolean) {}

  get snapshot() { return this.state; }

  private update(change: Partial<RideState>) {
    this.state = { ...this.state, ...change };
    this.onChange(this.state);
  }

  private request<T = unknown>(name: string, data = {}): Promise<T> {
    if (!this.connected) return Promise.reject(new Error("ELXIE disconnected"));
    const hello = name === "device.hello";
    const id = "p" + ++this.counter;
    const json = encode(name, data, id);
    return new Promise<T>((resolve, reject) => {
      const fail = (error: Error) => {
        const item = this.pending.get(id);
        if (!item) return;
        clearTimeout(item.timer);
        this.pending.delete(id);
        reject(error);
      };
      const timeout = () => fail(hello
        ? new ProductHelloTimeout("device.hello timed out")
        : new Error(`${name} timed out`));
      const timer = setTimeout(timeout, hello ? 2000 : 4000);
      this.pending.set(id, { name, timer, reject: fail, resolve: resolve as Pending["resolve"] });
      const epoch = this.generation;
      const current = () => this.pending.has(id) && (epoch === this.generation ||
        !["activity.startFreeRide", "control.acquire", "feedback.honk", "feedback.setLedColor"].includes(name));
      this.write(json, current, name === "control.stop").catch(fail);
    });
  }

  async connect() {
    this.connected = true;
    const hello = await this.request<{ protocol: { major: number }; firmware: string; capabilities: string[] }>(
      "device.hello", { client: { name: "elxie-pwa", version: "0.1.0" }, protocol: { major: 1, minor: 0 } });
    if (hello.protocol.major !== 1) throw new Error("VERSION_MISMATCH");
    const caps = hello.capabilities;
    this.update({ capabilities: caps, enabled: this.allowControl && caps.includes("activity.freeRide") && caps.includes("control.app") });
    await this.refresh();
    const groups = ["status", ...(this.state.enabled ? ["sensors"] : [])]
      .filter(group => caps.includes("telemetry." + group));
    if (groups.length) await this.request("telemetry.subscribe", { groups });
    return hello;
  }

  disconnect() {
    this.connected = false;
    for (const item of this.pending.values()) item.reject(new Error("ELXIE disconnected"));
    this.invalidate();
    clearTimeout(this.statusTimer);
    clearTimeout(this.remoteTimer);
    this.samples.clear();
    this.update(initialRide);
  }

  private async refresh() {
    const snapshot = await this.request<State>("device.getState");
    if (snapshot.owner !== "app" || snapshot.activity !== "freeRide") this.invalidate();
    this.update({ activity: snapshot.activity, owner: snapshot.owner });
    this.battery(snapshot, 0);
  }

  private battery(data: Battery, age: number | null) {
    clearTimeout(this.remoteTimer);
    clearTimeout(this.statusTimer);
    const valid = data.remoteConnected && age !== null && age <= 10000;
    this.update({ robotBatteryPct: data.robotBatteryPct, remoteConnected: data.remoteConnected,
      remoteBatteryPct: valid ? data.remoteBatteryPct : null });
    if (valid) this.remoteTimer = setTimeout(() => this.update({ remoteBatteryPct: null }), 10001 - age);
    this.statusTimer = setTimeout(() => this.update(unavailable), STATUS_TTL);
  }

  expectsResponse(id: string) { return this.pending.has(id); }

  receive(frame: Record<string, unknown>) {
    if (!this.connected) return;
    const pending = typeof frame.id === "string" ? this.pending.get(frame.id) : undefined;
    if (!validFrame(frame, "robot", pending?.name)) {
      if (frame.type === "res" && pending) pending.reject(new Error(`Invalid ELXIE response for ${pending.name}`));
      return;
    }
    if (frame.type === "res" && pending) {
      if (frame.ok === false && object(frame.error)) {
        pending.reject(new Error(String(frame.error.code)));
      } else {
        clearTimeout(pending.timer);
        this.pending.delete(frame.id as string);
        pending.resolve(frame.data);
      }
      return;
    }
    const data = frame.data as Record<string, unknown>;
    switch (frame.name) {
      case "device.stateChanged":
        if (data.activity !== "freeRide") this.invalidate();
        this.update({ activity: data.activity as Activity });
        break;
      case "control.ownerChanged":
        if (data.owner !== "app" || (this.session && data.sessionId !== this.session.sessionId)) this.invalidate();
        this.update({ owner: data.owner as Owner });
        break;
      case "control.stopped":
        if (data.reason === "stop" || data.reason === "leaseExpired") { this.neutral(); this.schedule(); }
        else this.invalidate();
        break;
      case "telemetry.status":
      case "telemetry.sensors": {
        const sample = data as Sample;
        const previous = this.samples.get(frame.name);
        if (previous) {
          const delta = (sample.seq - previous.seq) & 65535;
          if (!delta || delta >= 32768 || ((sample.uptimeMs - previous.uptimeMs) >>> 0) >= 0x80000000) return;
        }
        this.samples.set(frame.name, sample);
        if (frame.name === "telemetry.status") {
          this.battery(data as Battery, data.remoteBatteryAgeMs as number | null);
        } else if (this.session) {
          clearTimeout(this.sensorTimer);
          const sensors = data as Sensors;
          const remaining = SENSOR_TTL - sensors.sampleAgeMs;
          const expire = () => this.update({ sensors: null, stale: true });
          if (remaining <= 0) return expire();
          this.update({ sensors, stale: false });
          this.sensorTimer = setTimeout(expire, remaining);
        }
      }
    }
  }

  private neutral(resetGesture = true) {
    this.generation++;
    this.latestColor = undefined;
    this.vector = { x: 0, y: 0 };
    this.neutralPending = false;
    if (resetGesture) {
      this.gestureMoved = false;
      this.update({ reset: this.state.reset + 1 });
    }
  }

  private invalidate() {
    this.session = undefined;
    this.paused = false;
    clearTimeout(this.pulse);
    clearTimeout(this.sensorTimer);
    this.neutral();
    this.update({ driving: false, sensors: null, stale: false });
  }

  private async recover(error: unknown) {
    this.invalidate();
    if (!this.connected) return;
    this.update({ error: error instanceof Error ? error.message : "ELXIE control failed" });
    try { await this.refresh(); }
    catch { this.update({ error: "Robot state unavailable. Reconnect ELXIE.", enabled: false }); }
  }

  // A delayed dialog action must never toggle ownership in the opposite direction.
  async confirmControl(target: "app" | "remote") {
    if (!this.connected || !this.state.enabled || this.state.busy) return false;
    const session = this.session;
    if ((target === "remote") !== Boolean(session)) return false;
    this.update({ busy: true, error: null });
    try {
      if (session) {
        this.invalidate();
        const result = await this.request<State>("control.release", { sessionId: session.sessionId });
        this.update({ activity: result.activity, owner: result.owner });
      } else {
        const epoch = this.generation;
        if (this.state.activity !== "freeRide") {
          const result = await this.request<State>("activity.startFreeRide");
          if (result.activity !== "freeRide") throw new Error("Free Ride unavailable");
          this.update({ activity: result.activity });
        }
        if (epoch !== this.generation) return false;
        const grant = await this.request<Session>("control.acquire");
        if (epoch !== this.generation || grant.leaseMs <= 50) {
          if (this.connected) await this.request("control.release", { sessionId: grant.sessionId });
          if (epoch !== this.generation) throw new Error("Control request interrupted");
          throw new Error("Motion lease too short for this client");
        }
        this.session = grant;
        this.update({ owner: "app", driving: true });
        this.lastSent = performance.now();
        this.schedule();
      }
      return true;
    } catch (error) {
      await this.recover(error);
      return false;
    } finally { this.update({ busy: false }); }
  }

  private schedule() {
    clearTimeout(this.pulse);
    const session = this.session;
    if (!session) return;
    const moving = this.vector.x || this.vector.y;
    const interval = moving ? Math.max(50, Math.min(75, session.leaseMs / 2)) : session.sessionIdleMs / 2;
    this.pulse = setTimeout(() => {
      if (this.session !== session) return;
      if (moving && performance.now() - this.lastSent >= session.leaseMs) {
        void this.stop();
        return;
      }
      this.transmit();
    }, interval);
  }

  private transmit() {
    const session = this.session;
    if (!session) return;
    if (!this.writing) {
      const epoch = this.generation;
      const now = performance.now();
      this.lastSent = now;
      this.writing = true;
      const current = () => this.session === session && this.generation === epoch;
      // Send the centre sample before any direction from the other side of
      // the pad, even when a preceding Bluetooth write is still in progress.
      const neutral = this.neutralPending;
      const vector = neutral ? { x: 0, y: 0 } : this.vector;
      this.neutralPending = false;
      const line = encode("control.drive", { sessionId: session.sessionId, seq: this.sequence++ & 65535, ...vector });
      this.write(line, () => current() && performance.now() - now < session.leaseMs, false)
        .catch(error => { if (current()) void this.recover(error); })
        .finally(() => {
          this.writing = false;
          if (this.session !== session) return;
          if (this.neutralPending || (neutral && current() && (this.vector.x || this.vector.y))) this.transmit();
        });
    }
    this.schedule();
  }

  steer(dx: number, dy: number) {
    if (!this.session || this.paused || !Number.isFinite(dx) || !Number.isFinite(dy)) return;
    const scale = (n: number) => Math.round(Math.max(-1, Math.min(1, n)) * 1000);
    const idle = !this.vector.x && !this.vector.y;
    this.vector = { x: scale(dx), y: scale(dy) };
    if (!this.vector.x && !this.vector.y) {
      if (idle) return;
      this.neutral(false);
      this.neutralPending = true;
      this.transmit();
    } else {
      this.gestureMoved = true;
      if (idle) this.transmit();
    }
  }

  releaseSteering() {
    if (this.session && !this.paused && this.gestureMoved) {
      void this.stop();
    }
  }

  async stop() {
    this.neutral();
    this.schedule();
    try { await this.request("control.stop"); }
    catch (error) { await this.recover(error); }
  }

  pauseForExit() {
    if (this.session && !this.paused) {
      this.paused = true;
      return this.stop();
    }
    // A pending acquisition must never start a session on another screen.
    if (!this.session && this.state.busy) this.invalidate();
  }

  resume() { this.paused = false; }

  leave() {
    if (!this.session && !this.state.busy) return;
    this.invalidate();
    void this.stop();
  }

  async feedback(name: "feedback.honk" | "feedback.setLedColor", data: object) {
    const cap = name === "feedback.honk" ? name : "feedback.led";
    if (!this.session || this.paused || !this.state.capabilities.includes(cap)) throw new Error("Feedback unavailable");
    const session = this.session;
    try {
      if (name === "feedback.honk") {
        if (![...this.pending.values()].some(item => item.name === name)) await this.request(name, data);
        return;
      }
      // A wheel drag can yield many samples per GATT round trip.
      this.latestColor = data;
      if (this.sendingColor) return;
      this.sendingColor = true;
      try {
        while (this.latestColor && this.session === session) {
          const color = this.latestColor;
          this.latestColor = undefined;
          await this.request(name, color);
        }
      } finally { this.sendingColor = false; }
    } catch (error) {
      if (this.session === session) await this.recover(error);
      throw error;
    }
  }
}
