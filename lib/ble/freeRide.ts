import { readDeviceState, type Battery, type DeviceState, type Owner } from "./deviceState";
import type { ProductChannel } from "./productChannel";
import { BleError, ProductResponseError, bleErrorCode, bleErrorMessage } from "./errors";
import { logBle } from "./diagnostics";

type Session = { sessionId: string; leaseMs: number; sessionIdleMs: number };
type Sample = { seq: number; uptimeMs: number };
type Sensors = Sample & {
  distanceMm: number | null; distanceValid: boolean; headingDeg: number | null; headingValid: boolean;
  obstacleFrontLeft: boolean; obstacleFrontRight: boolean; suddenMotion: boolean;
  motionValid: boolean; touchActive: boolean; sampleAgeMs: number;
};

export type RideState = DeviceState & {
  capabilities: string[]; sensors: Sensors | null; stale: boolean;
  sensorSubscription: "off" | "pending" | "granted";
  enabled: boolean; driving: boolean; exited: boolean; busy: boolean; reset: number; error: string | null;
};
const unavailable = { robotBatteryPct: null, remoteBatteryPct: null, remoteConnected: null };
export const initialRide: RideState = {
  ...unavailable, activity: "idle", owner: "none", capabilities: [], sensors: null,
  stale: false, sensorSubscription: "off", enabled: false, driving: false, exited: false, busy: false, reset: 0, error: null,
};

const SENSOR_TTL = 600; // Three missed 5 Hz periods.
const STATUS_TTL = 3000;

export class FreeRide {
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
  private writeToken = 0;
  private writeWatchdog?: ReturnType<typeof setTimeout>;
  private stopsPending = 0;
  private latestColor?: object;
  private sendingColor = false;
  private connected = false;
  private paused = false;
  private pageOpen = false;
  private sensorSubscribed = false;
  private sensorAccepted = false;
  private sensorRevision = 0;
  onChange: (state: RideState) => void = () => {};

  constructor(private channel: ProductChannel, private allowControl: boolean) {
    channel.subscribe<Pick<DeviceState, "activity">>("device.stateChanged", data => {
      if (!this.connected) return;
      if (data.activity !== "freeRide") this.invalidate();
      this.update({ activity: data.activity });
    });
    channel.subscribe<{ owner: Owner; sessionId?: string }>("control.ownerChanged", data => {
      if (!this.connected) return;
      if (data.owner !== "app" || (this.session && data.sessionId !== this.session.sessionId)) this.invalidate();
      this.update({ owner: data.owner });
    });
    channel.subscribe<{ reason: string }>("control.stopped", data => {
      if (!this.connected) return;
      // A late frame stops the robot but keeps the child's grip: the next joystick movement drives again.
      if (data.reason === "stop" || data.reason === "leaseExpired") { this.neutral(data.reason === "stop"); this.schedule(); }
      else this.invalidate();
    });
    channel.subscribe<Battery & Sample & { remoteBatteryAgeMs: number | null }>("telemetry.status", data => {
      if (this.freshSample("telemetry.status", data)) this.battery(data, data.remoteBatteryAgeMs);
    });
    channel.subscribe<Sensors>("telemetry.sensors", sensors => {
      if (!this.pageOpen || !this.sensorAccepted || !this.session ||
        this.state.activity !== "freeRide" || this.state.owner !== "app" ||
        !this.freshSample("telemetry.sensors", sensors)) return;
      clearTimeout(this.sensorTimer);
      const remaining = SENSOR_TTL - sensors.sampleAgeMs;
      const expire = () => this.update({ sensors: null, stale: true });
      if (remaining <= 0) return expire();
      this.update({ sensors: { ...sensors,
        distanceMm: sensors.distanceValid ? sensors.distanceMm : null,
        headingDeg: sensors.headingValid ? sensors.headingDeg : null,
        suddenMotion: sensors.motionValid && sensors.suddenMotion,
      }, stale: false });
      this.sensorTimer = setTimeout(expire, remaining);
    });
  }

  get snapshot() { return this.state; }

  private update(change: Partial<RideState>) {
    this.state = { ...this.state, ...change };
    this.onChange(this.state);
  }

  private request<T = unknown>(name: string, data = {}): Promise<T> {
    if (!this.connected) return Promise.reject(new BleError("DISCONNECTED", "ELXIE disconnected"));
    const epoch = this.generation;
    const current = () => epoch === this.generation ||
      !["activity.startFreeRide", "control.acquire", "feedback.honk", "feedback.setLedColor"].includes(name);
    return this.channel.request<T>(name, data, { current, urgent: name === "control.stop" });
  }

  async connect(caps: string[], snapshot?: DeviceState) {
    this.connected = true;
    this.update({ capabilities: caps, enabled: this.allowControl && caps.includes("activity.freeRide") && caps.includes("control.app") });
    await this.refresh(snapshot);
    if (caps.includes("telemetry.status") && !caps.includes("sync.progress")) {
      await this.request("telemetry.subscribe", { groups: ["status"] });
    }
    this.subscribeSensors();
  }

  disconnect() {
    this.connected = false;
    this.sensorSubscribed = false;
    this.sensorAccepted = false;
    this.sensorRevision++;
    this.invalidate();
    clearTimeout(this.statusTimer);
    clearTimeout(this.remoteTimer);
    this.samples.clear();
    this.update(initialRide);
  }

  openPage() {
    this.pageOpen = true;
    this.subscribeSensors();
  }

  closePage() {
    this.pageOpen = false;
    const unsubscribe = this.connected && this.sensorSubscribed;
    this.sensorSubscribed = false;
    this.sensorAccepted = false;
    const revision = ++this.sensorRevision;
    clearTimeout(this.sensorTimer);
    this.update({ sensors: null, stale: false, sensorSubscription: "off" });
    if (unsubscribe) {
      void this.request("telemetry.unsubscribe", { groups: ["sensors"] })
        .catch(error => {
          if (revision === this.sensorRevision) this.sensorError(error);
        });
    }
  }

  private subscribeSensors() {
    if (!this.pageOpen || !this.connected || this.sensorSubscribed ||
      !this.state.capabilities.includes("telemetry.sensors")) return;
    this.sensorSubscribed = true;
    const revision = ++this.sensorRevision;
    this.update({ sensorSubscription: "pending" });
    void this.request<{ granted: string[]; pending: string[] }>("telemetry.subscribe", { groups: ["sensors"] })
      .then(reply => {
        if (revision !== this.sensorRevision) return;
        if (!reply.granted.includes("sensors") && !reply.pending.includes("sensors")) {
          throw new Error("Sensors unavailable");
        }
        this.sensorAccepted = true;
        this.update({ sensorSubscription: this.session ? "granted" : "pending" });
      })
      .catch(error => {
        if (revision !== this.sensorRevision) return;
        clearTimeout(this.sensorTimer);
        this.update({ sensors: null, stale: false, sensorSubscription: "off" });
        this.sensorError(error);
      });
  }

  private sensorError(error: unknown) {
    if (!this.connected) return;
    logBle("warn", "free_ride.sensorsFailed", { code: bleErrorCode(error) });
    this.update({ error: "Sensor subscription could not be updated. Reopen Free Ride to retry." });
  }

  private async refresh(initial?: DeviceState) {
    const snapshot = initial ?? await readDeviceState(this.channel);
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

  private freshSample(name: string, sample: Sample) {
    if (!this.connected) return false;
    const previous = this.samples.get(name);
    if (previous) {
      const delta = (sample.seq - previous.seq) & 65535;
      if (!delta || delta >= 32768 || ((sample.uptimeMs - previous.uptimeMs) >>> 0) >= 0x80000000) return false;
    }
    this.samples.set(name, sample);
    return true;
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
    clearTimeout(this.writeWatchdog);
    this.writing = false;
    this.paused = false;
    clearTimeout(this.pulse);
    clearTimeout(this.sensorTimer);
    this.neutral();
    this.update({ driving: false, exited: false, sensors: null, stale: false,
      sensorSubscription: this.sensorSubscribed ? "pending" : "off" });
  }

  private async recover(error: unknown, action: "control" | "feedback" = "control") {
    this.invalidate();
    if (!this.connected) return;
    logBle("warn", "free_ride.failed", { operation: action, code: bleErrorCode(error) });
    this.update({ error: bleErrorMessage(error, action) });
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
        const result = await this.request<DeviceState>("control.release", { sessionId: session.sessionId });
        this.update({ activity: result.activity, owner: result.owner });
      } else {
        const epoch = this.generation;
        if (this.state.activity !== "freeRide") {
          const result = await this.request<DeviceState>("activity.startFreeRide");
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
        this.update({ owner: "app", driving: true,
          sensorSubscription: this.sensorAccepted ? "granted" : this.sensorSubscribed ? "pending" : "off" });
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
    if (!session || this.paused || this.stopsPending) return;
    const moving = this.vector.x || this.vector.y;
    const interval = moving ? Math.max(50, Math.min(75, session.leaseMs / 2)) : session.sessionIdleMs / 2;
    this.pulse = setTimeout(() => {
      if (this.session !== session) return;
      this.transmit();
    }, interval);
  }

  private transmit() {
    const session = this.session;
    if (!session || this.paused || this.stopsPending || !this.freshControl()) return;
    if (!this.writing) {
      const epoch = this.generation;
      const now = performance.now();
      this.lastSent = now;
      this.writing = true;
      const current = () => !this.paused && this.session === session && this.generation === epoch;
      // Send the centre sample before any direction from the other side of
      // the pad, even when a preceding Bluetooth write is still in progress.
      const neutral = this.neutralPending;
      const vector = neutral ? { x: 0, y: 0 } : this.vector;
      this.neutralPending = false;
      const data = { sessionId: session.sessionId, seq: this.sequence++ & 65535, ...vector };
      // A Bluetooth write that never settles must not block every later drive frame. Once the lease
      // has passed, give up on it: held input is stopped, and fresh movement drives again.
      const token = ++this.writeToken;
      const settle = () => {
        if (this.writeToken !== token || !this.writing) return false;
        this.writing = false;
        clearTimeout(this.writeWatchdog);
        return true;
      };
      clearTimeout(this.writeWatchdog);
      this.writeWatchdog = setTimeout(() => {
        if (!settle() || this.session !== session) return;
        logBle("warn", "free_ride.writeStalled", { operation: "control.drive" });
        this.transmit();
      }, Math.max(100, session.leaseMs));
      this.channel.sendStream("control.drive", data, () => current() && performance.now() - now < session.leaseMs)
        .catch(error => {
          if (!current() || this.writeToken !== token || !this.writing) return;
          // Held up past the lease: stop, but keep the session. If the link is really down, the stop fails and recovers.
          if (performance.now() - now >= session.leaseMs) void this.stop(false);
          else void this.recover(error);
        })
        .finally(() => {
          if (!settle() || this.session !== session) return;
          if (this.neutralPending || (neutral && current() && (this.vector.x || this.vector.y))) this.transmit();
        });
    }
    this.schedule();
  }

  steer(dx: number, dy: number) {
    if (!this.session || this.paused || this.stopsPending || !Number.isFinite(dx) || !Number.isFinite(dy) || !this.freshControl()) return;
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
      if (idle) {
        // Nothing was moving, so the time since the last idle heartbeat is not a stale drive lease.
        // Without this, the first push after a pause becomes a stop.
        this.lastSent = performance.now();
        this.transmit();
      }
    }
  }

  releaseSteering() {
    if (this.session && !this.paused && this.gestureMoved) {
      void this.stop();
    }
  }

  async stop(resetGesture = true) {
    const session = this.session;
    this.stopsPending++;
    this.neutral(resetGesture);
    clearTimeout(this.pulse);
    try {
      await this.request("control.stop");
      if (this.session === session) this.lastSent = performance.now();
    }
    catch (error) { if (this.session === session) await this.recover(error); }
    finally {
      this.stopsPending--;
      this.schedule();
    }
  }

  private freshControl() {
    const session = this.session;
    if (!session) return false;
    const elapsed = performance.now() - this.lastSent;
    if (elapsed >= session.sessionIdleMs) {
      void this.recover(new ProductResponseError("SESSION_EXPIRED", false));
      return false;
    }
    if ((this.vector.x || this.vector.y) && elapsed >= session.leaseMs) {
      // Browser suspension or a blocked write must stop the old input; only fresh movement drives again.
      void this.stop(false);
      return false;
    }
    return true;
  }

  pauseForExit() {
    if (this.session && !this.paused) {
      this.paused = true;
      return this.stop();
    }
    // A pending acquisition must never start a session on another screen.
    if (!this.session && this.state.busy) this.invalidate();
  }

  resume() {
    // Cancelling the exit dialog allows fresh input. Actual page/tab exit
    // requires a confirmed release and a new acquisition before driving.
    if (this.state.exited) return;
    this.paused = false;
    this.schedule();
  }

  leave() {
    if (!this.session && !this.state.busy) return;
    void this.pauseForExit();
    if (this.session) this.update({ exited: true });
  }

  async feedback(name: "feedback.honk" | "feedback.setLedColor", data: object) {
    const cap = name === "feedback.honk" ? name : "feedback.led";
    if (!this.session || this.paused || this.stopsPending || !this.freshControl() ||
      this.state.owner !== "app" || this.state.activity !== "freeRide" ||
      !this.state.capabilities.includes(cap)) throw new Error("Feedback unavailable");
    const session = this.session;
    const epoch = this.generation;
    try {
      if (name === "feedback.honk") {
        if (!this.channel.hasPending(name)) await this.request(name, data);
        return;
      }
      // A wheel drag can yield many samples per GATT round trip.
      this.latestColor = data;
      if (this.sendingColor) return;
      this.sendingColor = true;
      try {
        while (this.latestColor && this.session === session && this.generation === epoch) {
          const color = this.latestColor;
          this.latestColor = undefined;
          await this.request(name, color);
        }
      } finally { this.sendingColor = false; }
    } catch (error) {
      if (this.session === session && this.generation === epoch) await this.recover(error, "feedback");
      throw error;
    }
  }
}
