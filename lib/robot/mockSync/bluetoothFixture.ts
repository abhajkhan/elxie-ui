import { BleTransport } from "../../ble/transport";
import { isUint64, type FixturePage, type FixtureSource, type Transfer } from "./snapshot";

export const fixtureRobotId = "4242001";
const deviceName = "ELXIE Sync Fixture";
const capability = "sync.fixture.v1";
const maxFrameBytes = 512;
const names: Readonly<Record<string, string>> = { "101": "Maya", "202": "Arun" };

type Transport = Pick<BleTransport, "connect" | "disconnect" | "write" | "subscribeToMessages" | "onDisconnect">;
type Pending = {
  id: string;
  resolve: (data: Record<string, unknown>) => void;
  reject: (error: Error) => void;
};

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readCursor(data: Record<string, unknown>) {
  const { robotId, generation, revision, transferId } = data;
  if (robotId !== fixtureRobotId || !isUint64(generation) || !isUint64(revision) || !isUint64(transferId)) {
    throw new Error("The Bluetooth fixture returned an invalid sync cursor.");
  }
  return { robotId, generation, revision, transferId };
}

export class BluetoothFixture implements FixtureSource {
  readonly robotId = fixtureRobotId;
  private readonly abort = new AbortController();
  private readonly unsubscribe: () => void;
  private readonly unsubscribeDisconnect: () => void;
  private requestId = 0;
  private pending?: Pending;
  private transfer?: Transfer;
  private ready = false;
  private nextPage = 0;
  private expiresAt = 0;

  private requireTransfer(transferId: string) {
    if (!this.ready || !this.transfer || this.transfer.transferId !== transferId || Date.now() >= this.expiresAt) {
      this.transfer = undefined;
      throw new Error("The Bluetooth fixture transfer expired. Begin a new snapshot.");
    }
    return this.transfer;
  }

  constructor(
    private readonly onDisconnected: () => void,
    private readonly transport: Transport = new BleTransport({
      maxResponseFrameBytes: maxFrameBytes,
      appWriteChunkSize: 20,
      skipVm: true,
    }),
  ) {
    this.unsubscribe = transport.subscribeToMessages(this.receive);
    this.unsubscribeDisconnect = transport.onDisconnect(() => this.disconnect());
  }

  async connect() {
    try {
      this.ready = false;
      this.transfer = undefined; // A new hello invalidates the previous transfer.
      await this.transport.connect(deviceName, this.abort.signal);
      const data = await this.request("cmd", "device.hello", {
        client: { name: "elxie-ui", version: "0.1.0" },
        protocol: { major: 1, minor: 1 },
      });
      if (!isObject(data.protocol) || data.protocol.major !== 1 ||
          !Array.isArray(data.capabilities) || !data.capabilities.includes(capability)) {
        throw new Error("This device did not advertise the supported ELXIE sync fixture.");
      }
      this.ready = true;
    } catch (err) {
      this.disconnect();
      throw err;
    }
  }

  disconnect() {
    if (this.abort.signal.aborted) return;
    this.ready = false;
    this.transfer = undefined;
    this.abort.abort();
    this.pending?.reject(new Error("Bluetooth fixture disconnected."));
    this.unsubscribe();
    this.unsubscribeDisconnect();
    this.transport.disconnect();
    this.onDisconnected();
  }

  async begin(): Promise<Transfer> {
    if (!this.ready) throw new Error("Connect to the Bluetooth fixture first.");
    this.transfer = undefined;
    const data = await this.request("query", "sync.fixture.begin", {});
    const cursor = readCursor(data);
    const { pageCount, activeProfileId } = data;
    if (pageCount !== 2 || (activeProfileId !== null && !isUint64(activeProfileId))) {
      throw new Error("The Bluetooth fixture returned an invalid snapshot header.");
    }
    this.transfer = { ...cursor, pageCount, activeProfileId };
    this.nextPage = 0;
    this.expiresAt = Date.now() + 30_000;
    return this.transfer;
  }

  async readPage(transferId: string, index: number): Promise<FixturePage> {
    const transfer = this.requireTransfer(transferId);
    if (!Number.isInteger(index) || index < 0 || index > this.nextPage || index >= transfer.pageCount) throw new Error("Read Bluetooth fixture pages in ascending order.");
    const data = await this.request("query", "sync.fixture.page", { transferId, index });
    this.requireTransfer(transferId);
    const cursor = readCursor(data);
    const { profile } = data;
    if (cursor.transferId !== transferId || cursor.generation !== transfer.generation || cursor.revision !== transfer.revision ||
        data.index !== index || !isObject(profile) || !isUint64(profile.id) ||
        !names[profile.id] || typeof profile.stars !== "number" || typeof profile.petScore !== "number") {
      throw new Error("The Bluetooth fixture returned an invalid profile page.");
    }
    this.nextPage = Math.max(this.nextPage, index + 1);
    this.expiresAt = Date.now() + 30_000;
    return { ...cursor, index, profile: { id: profile.id, name: names[profile.id], stars: profile.stars, petScore: profile.petScore } };
  }

  async acknowledgeReceipt(transferId: string): Promise<void> {
    const transfer = this.requireTransfer(transferId);
    if (this.nextPage !== transfer.pageCount) throw new Error("Read the complete Bluetooth fixture before acknowledging it.");
    const data = await this.request("cmd", "sync.fixture.ackLocal", { transferId });
    this.requireTransfer(transferId);
    const cursor = readCursor(data);
    if (!transfer || data.accepted !== true || cursor.transferId !== transferId ||
        cursor.generation !== transfer.generation || cursor.revision !== transfer.revision) {
      throw new Error("The Bluetooth fixture did not confirm this snapshot’s receipt.");
    }
    this.expiresAt = Date.now() + 30_000;
  }

  private request(type: "cmd" | "query", name: string, data: object): Promise<Record<string, unknown>> {
    this.abort.signal.throwIfAborted();
    if (this.pending) throw new Error("A Bluetooth fixture request is already running.");
    const id = "f" + ++this.requestId;
    const bytes = new TextEncoder().encode(JSON.stringify({ v: 1, type, id, name, data }) + "\n");
    if (bytes.length > maxFrameBytes) throw new Error("The Bluetooth fixture request is too large.");

    return new Promise((resolve, reject) => {
      const finish = () => {
        if (this.pending?.id !== id) return false;
        clearTimeout(timer);
        this.pending = undefined;
        return true;
      };
      const fail = (error: Error) => {
        if (finish()) { this.transfer = undefined; reject(error); }
      };
      const timer = setTimeout(() => fail(new Error(`Bluetooth fixture timed out during ${name}.`)), 8000);
      this.pending = {
        id,
        resolve: result => { if (finish()) resolve(result); },
        reject: fail,
      };
      void this.transport.write(bytes).catch(fail);
    });
  }

  private receive = (line: string) => {
    const pending = this.pending;
    if (!pending) return;

    let frame: unknown;
    try {
      frame = JSON.parse(line);
    } catch {
      return;
    }
    if (!isObject(frame) || frame.type !== "res" || frame.id !== pending.id) return;
    if (frame.v === 1 && frame.ok === true && isObject(frame.data)) {
      pending.resolve(frame.data);
    } else if (frame.v === 1 && frame.ok === false && isObject(frame.error) &&
               typeof frame.error.code === "string" && typeof frame.error.retryable === "boolean") {
      const revoked = frame.error.code === "INVALID_STATE";
      pending.reject(new Error(`Bluetooth fixture returned ${frame.error.code}.${revoked ? " Reconnect with a fresh hello." : ""}`));
      if (revoked) this.disconnect();
    } else {
      pending.reject(new Error("The Bluetooth fixture returned an invalid response."));
    }
  };
}
