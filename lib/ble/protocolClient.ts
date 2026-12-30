"use client";

import { FreeRide } from "./freeRide";
import { helloDevice, watchCompanionState, type CompanionState } from "./deviceState";
import { ProductChannel } from "./productChannel";
import { watchRuleMission } from "./ruleMission";
import { BleTransport } from "./transport";
import { BleError, ProductResponseError, bleErrorCode } from "./errors";
import { logBle } from "./diagnostics";
import { pullFixtureMissions, pullMissions, flushMissionCloud, uploadMissionView, type MissionStorage, type MissionView, type CloudReceipt, type ProfileFilter } from "./missionSync";
import type { MissionInput, MissionState } from "../domain/ruleMission";
import type { MissionCommand } from "../domain/rules";

const MAX_HELLO_ATTEMPTS = 3;

export class ProtocolClient {
  private readonly product: ProductChannel;
  private isHandshakeDone = false;
  readonly ride: FreeRide;
  private capabilities: string[] = [];
  private robotId: string | null = null;
  private progressGeneration: string | null = null;
  private progressEpoch = 0;
  private progressQueue: Promise<unknown> = Promise.resolve();
  private stopCompanion?: () => void;
  private stopMission?: () => void;
  private rejectCompanion?: (error: unknown) => void;
  onCompanionState: (state: CompanionState | null, switched: boolean) => void = () => {};
  onCompanionError: (error: unknown) => void = () => {};
  /** Missions 3.3-3.5 on ELXIE; null when none is open. */
  onMission: (mission: MissionState | null) => void = () => {};

  private fixture = false;

  constructor(private readonly transport = new BleTransport(), private readonly allowFixture = false) {
    // One characteristic write per drive frame keeps steering latency down.
    this.product = new ProductChannel((line, current, urgent) => transport.write(line, this.fixture || (allowFixture && transport.getDeviceName() === "ELXIE Sync Fixture") ? 20 : undefined, current, urgent));
    // Free Ride follows the robot's advertised capabilities in every build.
    // Set NEXT_PUBLIC_ELXIE_FREE_RIDE=false to switch it off (build-time).
    this.ride = new FreeRide(this.product, process.env.NEXT_PUBLIC_ELXIE_FREE_RIDE !== "false");

    transport.subscribeToMessages(line => { this.product.receiveLine(line); });
    transport.subscribeToConnectionChange(connected => {
      if (connected) return;
      this.clearSession();
      logBle("info", "link.disconnected", transport.getConnectionDiagnostics());
    });
  }

  isConnected() { return this.transport.isConnected(); }
  isHandshakeComplete() { return this.isConnected() && this.isHandshakeDone; }
  getVmChannel() { return this.transport.getVmChannel(); }
  onConnectionChange(callback: (connected: boolean) => void) {
    return this.transport.subscribeToConnectionChange(callback);
  }

  async connect() {
    logBle("info", "connection.start");
    try {
      await this.transport.connect();
      this.product.open();
      const hello = await this.negotiateHello();
      logBle("info", "handshake.accepted", {
        ...this.transport.getConnectionDiagnostics(), major: hello.protocol.major, minor: hello.protocol.minor,
      });
      this.fixture = hello.capabilities.includes("sync.fixture.v1");
      if (this.fixture && (!this.allowFixture || !hello.capabilities.includes("profile.active"))) {
        throw new BleError("INVALID_RESPONSE", "Use the isolated Bluetooth fixture screen for this device");
      }
      let companion: CompanionState | undefined;
      if (hello.capabilities.includes("profile.active")) {
        companion = await new Promise<CompanionState>((resolve, reject) => {
          this.rejectCompanion = reject;
          this.stopCompanion = watchCompanionState(this.product, (state, switched) => {
            if (this.progressGeneration !== (state?.companion.generation ?? null)) this.progressEpoch++;
            this.progressGeneration = state?.companion.generation ?? null;
            this.onCompanionState(state, switched);
            if (state) { this.rejectCompanion = undefined; resolve(state); }
          }, error => { this.rejectCompanion = undefined; this.onCompanionError(error); reject(error); });
        });
      }
      if (this.fixture && companion?.companion.robotId !== "4242001") {
        throw new BleError("INVALID_RESPONSE", "Unexpected sync fixture identity");
      }
      await this.ride.connect(hello.capabilities, companion);
      this.capabilities = hello.capabilities;
      this.robotId = companion?.companion.robotId ?? null;
      if (!this.isConnected()) throw new BleError("DISCONNECTED", "Bluetooth disconnected during setup");
      this.isHandshakeDone = true;
      if (this.capabilities.includes("mission.rule")) {
        this.stopMission = watchRuleMission(this.product, mission => this.onMission(mission));
      }
      logBle("info", "connection.ready", this.transport.getConnectionDiagnostics());
      return { name: companion?.companion.name ?? this.transport.getDeviceName() ?? "ELXIE", firmware: hello.firmware };
    } catch (error) {
      const code = bleErrorCode(error);
      logBle(code === "NO_DEVICE_SELECTED" ? "debug" : "warn", "connection.failed", {
        ...this.transport.getConnectionDiagnostics(), code,
        browserError: error instanceof DOMException ? error.name : undefined,
      });
      this.disconnect();
      throw error;
    }
  }

  private async negotiateHello() {
    // The robot may still be reading its profile card when the BLE link comes up.
    for (let attempt = 1; ; attempt++) {
      try {
        return await helloDevice(this.product);
      } catch (error) {
        if (bleErrorCode(error) !== "HELLO_TIMEOUT" || !this.isConnected() || attempt === MAX_HELLO_ATTEMPTS) throw error;
        logBle("debug", "handshake.retry", { ...this.transport.getConnectionDiagnostics(), code: "HELLO_TIMEOUT" });
      }
    }
  }

  supportsProfileLink() { return !this.fixture && this.isHandshakeComplete() && this.capabilities.includes("profile.link"); }

  supportsMissionSync() { return this.isHandshakeComplete() && this.capabilities.includes("sync.progress"); }

  syncMissions(robotId: string, storage: MissionStorage, current: () => boolean = () => true,
    upload: (view: MissionView) => Promise<CloudReceipt[]> = uploadMissionView, keep: ProfileFilter = () => true) {
    const epoch = this.progressEpoch;
    const valid = () => current() && epoch === this.progressEpoch && this.isHandshakeComplete() && this.robotId === robotId;
    const run = this.progressQueue.catch(() => {}).then(async () => {
      if (!this.supportsMissionSync()) throw new BleError("UNSUPPORTED", "This firmware does not advertise sync.progress.");
      if (!valid()) throw new ProductResponseError("INVALID_STATE", true);
      if (this.fixture) {
        await pullFixtureMissions(this.product, storage, valid);
        return;
      }
      await pullMissions(this.product, robotId, storage, valid, keep);
      await flushMissionCloud(this.product, storage, upload, valid, keep);
    });
    this.progressQueue = run;
    return run;
  }

  // ok means ELXIE took the command. What the mission made of it comes with the next state.
  async joinMission(attemptId: string) { await this.product.request("mission.join", { attemptId }); }
  async sendMissionRule(attemptId: string, then: MissionCommand) {
    await this.product.request("mission.setRule", { attemptId, if: "objectInFront", then });
  }
  async sendMissionInput(attemptId: string, input: MissionInput) {
    await this.product.request("mission.input", { attemptId, input });
  }

  private requireProfileLink(robotId: string) {
    if (!this.supportsProfileLink()) throw new BleError("UNSUPPORTED", "This firmware does not advertise profile.link. Update ELXIE’s firmware.");
    if (this.robotId !== robotId) throw new ProductResponseError("UNAUTHORIZED", false);
  }

  async beginProfileLink(robotId: string) {
    this.requireProfileLink(robotId);
    return this.product.request<{ linkId: string; cardId: string }>("profile.beginLink");
  }

  async linkProfile(robotId: string, input: { linkId: string; profileId: string; name: string }, cardId: string) {
    this.requireProfileLink(robotId);
    const result = await this.product.request<{ profileId: string; cardId: string }>("profile.link", input);
    if (result.profileId !== input.profileId || result.cardId !== cardId) {
      throw new BleError("INVALID_RESPONSE", "ELXIE’s reply did not match the reserved profile and card.");
    }
    return result;
  }

  disconnect() {
    this.clearSession();
    this.transport.disconnect();
  }

  private clearSession() {
    this.progressEpoch++;
    this.progressGeneration = null;
    this.isHandshakeDone = false;
    this.capabilities = [];
    this.robotId = null;
    this.fixture = false;
    this.rejectCompanion?.(new BleError("DISCONNECTED", "ELXIE disconnected during state read"));
    this.rejectCompanion = undefined;
    this.stopCompanion?.();
    this.stopCompanion = undefined;
    this.onCompanionState(null, false);
    if (this.stopMission) {
      this.stopMission();
      this.stopMission = undefined;
      this.onMission(null);
    }
    this.product.close();
    this.ride.disconnect();
  }
}
