import frames from "@elxie/product-contract/sync-fixture-0.1.0.frames.json";
import { BLE_RX_CHARACTERISTIC_UUID, BLE_SERVICE_UUID, BLE_TX_CHARACTERISTIC_UUID } from "../../ble/constants";

type Request = (typeof frames.frames)[number]["request"];
type Response = {
  v: number;
  type: string;
  id: string;
  ok: boolean;
  data?: Record<string, unknown>;
  error?: { code: string; retryable: boolean };
};

class Characteristic extends EventTarget {
  value: DataView | null = null;
  constructor(private readonly onWrite: (bytes: Uint8Array) => void = () => {}) { super(); }
  async startNotifications() {}
  async writeValue(data: ArrayBuffer | ArrayBufferView) {
    this.onWrite(ArrayBuffer.isView(data) ? new Uint8Array(data.buffer, data.byteOffset, data.byteLength) : new Uint8Array(data));
  }
  notify(bytes: Uint8Array) {
    this.value = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    this.dispatchEvent(new Event("characteristicvaluechanged"));
  }
}

/** Test double at the Web Bluetooth boundary using the firmware’s checked-in examples. */
export class TestFixtureGatt extends EventTarget {
  readonly requests: Request[] = [];
  readonly writeLengths: number[] = [];
  readonly name = "ELXIE Sync Fixture";
  updated = false;
  disconnectOnPage?: number;
  wrongAckRevision = false;
  advertiseCapability = true;
  revoked = false;
  notificationsStarted = false;
  companionReply?: (request: { name: string; data: Record<string, unknown> }) => Record<string, unknown> | undefined;
  private partial = "";
  private readonly tx = new Characteristic();
  private readonly rx = new Characteristic(bytes => this.receive(bytes));

  readonly gatt = {
    connected: false,
    connect: async () => {
      this.gatt.connected = true;
      return this.gatt;
    },
    getPrimaryService: async (uuid: string) => {
      if (uuid !== BLE_SERVICE_UUID) throw new Error("Fixture only exposes the Nordic UART service");
      return { getCharacteristic: async (characteristic: string) => {
        if (characteristic === BLE_RX_CHARACTERISTIC_UUID) return this.rx;
        if (characteristic === BLE_TX_CHARACTERISTIC_UUID) {
          this.tx.startNotifications = async () => { this.notificationsStarted = true; };
          return this.tx;
        }
        throw new Error("Unexpected fixture characteristic");
      } };
    },
    disconnect: () => {
      if (!this.gatt.connected) return;
      this.gatt.connected = false;
      this.partial = "";
      this.dispatchEvent(new Event("gattserverdisconnected"));
    },
  };

  emit(name: string, data: object) {
    this.notify({ v: 1, type: "event", name, data });
  }

  private notify(frame: object) {
    const reply = new TextEncoder().encode(JSON.stringify(frame) + "\n");
    for (let offset = 0; offset < reply.length; offset += 17) this.tx.notify(reply.subarray(offset, offset + 17));
  }

  private receive(bytes: Uint8Array) {
    this.writeLengths.push(bytes.length);
    this.partial += new TextDecoder().decode(bytes);
    if (!this.partial.endsWith("\n")) return;
    const request: Request = JSON.parse(this.partial);
    this.partial = "";
    if (!this.notificationsStarted) throw new Error("Request before notifications");
    this.requests.push(request);
    if (request.name === "sync.fixture.page" && this.disconnectOnPage === request.data.index) {
      this.gatt.disconnect();
      return;
    }

    const [hello, begin, maya, arun, ack, expired, updatedBegin, updatedMaya] = frames.frames;
    let response: Response;
    const companion = this.companionReply?.(request);
    if (companion) response = { v: 1, type: "res", id: request.id, ok: true, data: companion };
    else switch (request.name) {
      case "device.hello":
        response = structuredClone(hello.response);
        if (!this.advertiseCapability && response.data) response.data.capabilities = [];
        break;
      case "sync.fixture.begin":
        response = this.updated ? updatedBegin.response : begin.response;
        break;
      case "sync.fixture.page":
      case "sync.fixture.ackLocal": {
        const cursor = (this.updated ? updatedBegin : begin).response.data;
        if (!cursor?.transferId || !cursor.revision || request.data.transferId !== cursor.transferId) {
          response = expired.response;
        } else {
          const page = this.updated ? updatedMaya : maya;
          response = request.name === "sync.fixture.ackLocal" ? ack.response : request.data.index === 0 ? page.response : arun.response;
          const revision = request.name === "sync.fixture.ackLocal" && this.wrongAckRevision ? "1" : cursor.revision;
          response = { ...response, data: { ...response.data, transferId: cursor.transferId, revision } };
        }
        break;
      }
      default:
        throw new Error("Unexpected fixture request");
    }

    if (this.revoked && request.name !== "device.hello") response = {
      v: 1, type: "res", id: request.id, ok: false, error: { code: "INVALID_STATE", retryable: false },
    };
    if (request.name === "device.hello") this.revoked = false;
    this.notify({ ...response, id: request.id });
  }
}
