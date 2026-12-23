// Minimal Web Bluetooth type shims for environments where DOM lib lacks them
declare global {
  interface Navigator {
    bluetooth?: {
      requestDevice(
        options:
          | {
              filters: Array<{ name?: string; services?: string[] }>;
              optionalServices?: string[];
            }
          | {
              acceptAllDevices: boolean;
              optionalServices?: string[];
            }
      ): Promise<BluetoothDevice>;
    };
  }

  interface BluetoothRemoteGATTCharacteristic {
    value: DataView | null;
    startNotifications(): Promise<void>;
    stopNotifications?(): Promise<void>;
    writeValue(data: BufferSource): Promise<void>;
    addEventListener(
      type: string,
      listener: EventListenerOrEventListenerObject
    ): void;
    removeEventListener(
      type: string,
      listener: EventListenerOrEventListenerObject
    ): void;
  }

  interface BluetoothRemoteGATTServer {
    connect(): Promise<BluetoothRemoteGATTServer>;
    getPrimaryService(uuid: string): Promise<{
      getCharacteristic(
        uuid: string
      ): Promise<BluetoothRemoteGATTCharacteristic>;
    }>;
    connected?: boolean;
    disconnect(): void;
  }

  interface BluetoothDevice {
    id?: string;
    name?: string;
    gatt?: BluetoothRemoteGATTServer | null;
    addEventListener(
      type: string,
      listener: EventListenerOrEventListenerObject
    ): void;
    removeEventListener(
      type: string,
      listener: EventListenerOrEventListenerObject
    ): void;
  }
}

import { LineReader } from "./lineReader";
import { maxFrameBytes } from "./product";
import { BleError, bleErrorCode } from "./errors";
import { logBle } from "./diagnostics";
import {
  BLE_DEVICE_NAME,
  BLE_RX_CHARACTERISTIC_UUID,
  BLE_SERVICE_UUID,
  BLE_TX_CHARACTERISTIC_UUID,
  BLE_VM_CHUNK_SIZE,
  BLE_VM_RX_CHARACTERISTIC_UUID,
  BLE_VM_SERVICE_UUID,
  BLE_VM_TX_CHARACTERISTIC_UUID,
} from "./constants";

export type MessageCallback = (message: string) => void;
export type ConnectionCallback = (connected: boolean) => void;
export type VmDataCallback = (data: Uint8Array) => void;

/**
 * Raw byte pipe to the Elxie Blocks VM service on the shared GATT connection.
 */
export type VmChannel = {
  write: (data: Uint8Array) => Promise<void>;
  subscribe: (callback: VmDataCallback) => () => void;
};

type QueuedWrite = {
  channel: "app" | "vm";
  data: Uint8Array;
  chunkSize?: number;
  current?: () => boolean;
  urgent?: boolean;
  resolve: () => void;
  reject: (error: Error) => void;
};

const MIN_WRITE_INTERVAL_MS = 30;
const MAX_QUEUE_SIZE = 16;
let nextConnectionId = 0;

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Clean Web Bluetooth Transport Layer for Protocol v1.
 * Responsible ONLY for Web Bluetooth GATT connection, UTF-8 data encoding/decoding,
 * write queueing, and newline message framing.
 */
type TransportOptions = {
  maxResponseFrameBytes?: number;
  appWriteChunkSize?: number;
  skipVm?: boolean;
  includeSyncFixture?: boolean;
};

/** Pending clean disconnects, per device, so a reconnect never races the old link closing. */
const teardowns = new WeakMap<object, Promise<void>>();

export class BleTransport {
  private device: BluetoothDevice | null = null;
  private connectionEpoch = 0;
  private connectionDiagnostics = { connectionId: 0, stage: "idle", rxNotifications: 0, rxBytes: 0, rxLines: 0 };
  private rxCharacteristic: BluetoothRemoteGATTCharacteristic | null = null;
  private txCharacteristic: BluetoothRemoteGATTCharacteristic | null = null;
  private vmRxCharacteristic: BluetoothRemoteGATTCharacteristic | null = null;
  private vmTxCharacteristic: BluetoothRemoteGATTCharacteristic | null = null;

  private isWriting: boolean = false;
  private lastWriteAt: number = 0;
  private writeQueue: QueuedWrite[] = [];

  private messageSubscribers: Set<MessageCallback> = new Set();
  private connectionSubscribers: Set<ConnectionCallback> = new Set();
  private vmSubscribers: Set<VmDataCallback> = new Set();
  private readonly lineReader: LineReader;

  constructor(private readonly options: TransportOptions = {}) {
    this.lineReader = new LineReader(options.maxResponseFrameBytes ?? maxFrameBytes);
  }

  /**
   * Returns true if connected to the BLE GATT server.
   */
  isConnected(): boolean {
    return Boolean(this.device?.gatt?.connected);
  }

  getDeviceName() { return this.device?.name; }

  getConnectionDiagnostics() { return { ...this.connectionDiagnostics }; }

  private traceSetup(stage: string) {
    this.connectionDiagnostics.stage = stage;
    logBle("debug", "gatt.setup", this.getConnectionDiagnostics());
  }

  /**
   * Returns true if the connected firmware exposes the Elxie Blocks VM service.
   */
  hasVmChannel(): boolean {
    return this.isConnected() && this.vmRxCharacteristic !== null;
  }

  /**
   * Byte pipe to the VM service, or null when the firmware has no VM service.
   */
  getVmChannel(): VmChannel | null {
    if (!this.hasVmChannel()) return null;
    return {
      write: (data) => this.enqueueWrite("vm", data),
      subscribe: (callback) => {
        this.vmSubscribers.add(callback);
        return () => {
          this.vmSubscribers.delete(callback);
        };
      },
    };
  }

  /**
   * Connect to the Web Bluetooth device matching Nordic UART Service (NUS).
   */
  async connect(deviceName?: string, signal?: AbortSignal): Promise<void> {
    if (!navigator.bluetooth) {
      throw new BleError("UNSUPPORTED", "Web Bluetooth is unavailable");
    }

    if (this.isConnected()) {
      return;
    }

    const epoch = ++this.connectionEpoch;
    const checkAttempt = () => {
      signal?.throwIfAborted();
      if (epoch !== this.connectionEpoch) throw new BleError("DISCONNECTED", "Bluetooth disconnected during setup");
    };
    checkAttempt();
    this.lineReader.reset();
    this.connectionDiagnostics = { connectionId: ++nextConnectionId, stage: "chooser", rxNotifications: 0, rxBytes: 0, rxLines: 0 };
    this.traceSetup("chooser");

    const targetName = deviceName ?? BLE_DEVICE_NAME;

    const device = await navigator.bluetooth.requestDevice({
      filters: [{ name: targetName }, ...(!deviceName && this.options.includeSyncFixture ? [{ name: "ELXIE Sync Fixture" }] : [])],
      optionalServices: this.options.skipVm ? [BLE_SERVICE_UUID] : [BLE_SERVICE_UUID, BLE_VM_SERVICE_UUID],
    });

    await teardowns.get(device); // a previous link to this device must finish closing first
    checkAttempt();
    this.device = device;
    if (!device.gatt) {
      throw new BleError("SERVICE_UNAVAILABLE", "Bluetooth GATT server is unavailable");
    }

    device.addEventListener("gattserverdisconnected", this.handleDisconnect);
    this.traceSetup("gatt_connect");
    const server = await device.gatt.connect();
    if (server.connected && (signal?.aborted || (epoch !== this.connectionEpoch && this.device?.gatt !== server))) {
      server.disconnect();
    }
    const checkLink = () => {
      checkAttempt();
      if (!server.connected) throw new BleError("DISCONNECTED", "Bluetooth disconnected during setup");
    };
    checkLink();
    const { rx, tx } = await (async () => {
      try {
        this.traceSetup("product_service");
        const service = await server.getPrimaryService(BLE_SERVICE_UUID);
        checkLink();
        this.traceSetup("product_rx_characteristic");
        const rx = await service.getCharacteristic(BLE_RX_CHARACTERISTIC_UUID);
        checkLink();
        this.traceSetup("product_tx_characteristic");
        const tx = await service.getCharacteristic(BLE_TX_CHARACTERISTIC_UUID);
        return { rx, tx };
      } catch (error) {
        if (error instanceof DOMException && error.name === "NotFoundError") {
          throw new BleError("SERVICE_UNAVAILABLE", "ELXIE product service is unavailable");
        }
        throw error;
      }
    })();
    checkLink();
    this.traceSetup("product_start_notifications");
    await tx.startNotifications();
    checkLink();
    this.rxCharacteristic = rx;
    this.txCharacteristic = tx;
    this.txCharacteristic.addEventListener("characteristicvaluechanged", this.handleNotification);
    logBle("debug", "product.notifications_ready", this.getConnectionDiagnostics());

    if (!this.options.skipVm) {
      this.traceSetup("optional_vm_service");
      await this.attachVmService(server, epoch);
    }
    checkLink();

    this.traceSetup("ready");
    this.notifyConnectionState(true);
  }

  /**
   * Disconnect from the Web Bluetooth GATT server and cleanup resources.
   */
  disconnect(): void {
    const device = this.device;
    if (device?.gatt?.connected) logBle("debug", "link.disconnect_requested", this.getConnectionDiagnostics());
    const notifying = [this.txCharacteristic, this.vmTxCharacteristic];
    this.cleanup();

    const gatt = device?.gatt;
    if (!gatt?.connected) return;
    // Release the notification subscriptions first so a reconnect starts from a clean state.
    // The wait is bounded, and connect() waits for it before opening a new link.
    const stopped = Promise.allSettled(notifying.map(c => c?.stopNotifications?.()));
    const timeout = new Promise<void>(resolve => setTimeout(resolve, 500));
    teardowns.set(device!, Promise.race([stopped, timeout]).then(() => {
      if (gatt.connected) gatt.disconnect();
    }));
  }

  /**
   * Write UTF-8 string or Uint8Array payload to the RX characteristic.
   * Appends newline delimiter if required for line framing when string is passed.
   */
  async write(
    data: string | Uint8Array,
    chunkSize = this.options.appWriteChunkSize,
    current?: () => boolean,
    urgent = false,
  ): Promise<void> {
    if (!this.rxCharacteristic || !this.isConnected()) {
      throw new Error("BLE transport is not connected.");
    }

    let bytes: Uint8Array;
    if (typeof data === "string") {
      const payload = data.endsWith("\n") ? data : data + "\n";
      bytes = new TextEncoder().encode(payload);
    } else {
      bytes = data;
    }

    return this.enqueueWrite("app", bytes, chunkSize, current, urgent);
  }

  /**
   * Both services share one queue: Web Bluetooth rejects overlapping GATT
   * operations on the same connection.
   */
  private enqueueWrite(
    channel: QueuedWrite["channel"], bytes: Uint8Array, chunkSize?: number, current?: () => boolean, urgent = false,
  ): Promise<void> {
    if (channel === "vm" && !this.hasVmChannel()) {
      return Promise.reject(new Error("BLE transport is not connected."));
    }

    return new Promise((resolve, reject) => {
      const item = { channel, data: bytes, chunkSize, current, urgent, resolve, reject };
      if (urgent) this.writeQueue.unshift(item);
      else this.writeQueue.push(item);

      // Drop stale app writes (joystick spam) first; VM frames are part of an
      // acknowledged upload and must not be dropped.
      while (this.writeQueue.length > MAX_QUEUE_SIZE) {
        const index = this.writeQueue.findIndex(item => item.channel === "app" && !item.urgent);
        if (index < 0) break;
        const [dropped] = this.writeQueue.splice(index, 1);
        dropped.reject(new Error("BLE transport write queue overflow."));
      }

      void this.flushWriteQueue();
    });
  }

  private async attachVmService(server: BluetoothRemoteGATTServer, epoch: number): Promise<void> {
    try {
      const vmService = await server.getPrimaryService(BLE_VM_SERVICE_UUID);
      const vmRx = await vmService.getCharacteristic(BLE_VM_RX_CHARACTERISTIC_UUID);
      const vmTx = await vmService.getCharacteristic(BLE_VM_TX_CHARACTERISTIC_UUID);
      if (epoch !== this.connectionEpoch || !server.connected) return;
      await vmTx.startNotifications();
      if (epoch !== this.connectionEpoch || !server.connected) return;
      vmTx.addEventListener("characteristicvaluechanged", this.handleVmNotification);
      this.vmRxCharacteristic = vmRx;
      this.vmTxCharacteristic = vmTx;
      console.info("[BLE Transport] Elxie Blocks VM service attached");
    } catch (error) {
      // Game-only firmware: the app works as before, Blocks connects on its own.
      console.info("[BLE Transport] Elxie Blocks VM service not available", error);
    }
  }

  /**
   * Subscribe to raw incoming text messages emitted when newline framing is reached.
   * Returns an unsubscribe function.
   */
  subscribeToMessages(callback: MessageCallback): () => void {
    this.messageSubscribers.add(callback);
    return () => {
      this.messageSubscribers.delete(callback);
    };
  }

  /**
   * Subscribe to connection state changes (true = connected, false = disconnected).
   * Returns an unsubscribe function.
   */
  subscribeToConnectionChange(callback: ConnectionCallback): () => void {
    this.connectionSubscribers.add(callback);
    return () => {
      this.connectionSubscribers.delete(callback);
    };
  }

  /**
   * Convenience helper to listen for connection event.
   */
  onConnect(callback: () => void): () => void {
    return this.subscribeToConnectionChange((connected) => {
      if (connected) callback();
    });
  }

  /**
   * Convenience helper to listen for disconnection event.
   */
  onDisconnect(callback: () => void): () => void {
    return this.subscribeToConnectionChange((connected) => {
      if (!connected) callback();
    });
  }

  private async flushWriteQueue(): Promise<void> {
    if (this.isWriting) return;
    this.isWriting = true;

    try {
      while (this.writeQueue.length > 0) {
        const item = this.writeQueue.shift();

        if (!item) continue;

        const characteristic =
          item.channel === "vm" ? this.vmRxCharacteristic : this.rxCharacteristic;

        if (!characteristic || !this.isConnected()) {
          item.reject(new Error("BLE transport is not connected."));
          continue;
        }

        const sinceLastWrite = performance.now() - this.lastWriteAt;
        if (sinceLastWrite < MIN_WRITE_INTERVAL_MS) {
          await delay(MIN_WRITE_INTERVAL_MS - sinceLastWrite);
        }

        try {
          const activeCharacteristic = () => item.channel === "vm" ? this.vmRxCharacteristic : this.rxCharacteristic;
          if (characteristic !== activeCharacteristic() || !this.isConnected() || (item.current && !item.current())) {
            item.reject(new Error("Cancelled obsolete BLE write."));
            continue;
          }
          // Check eligibility before writing the first fragment. The remaining
          // fragments must stay together so a queued stop starts on a new line.
          const chunkSize = item.channel === "vm" ? BLE_VM_CHUNK_SIZE : item.chunkSize;
          if (chunkSize) {
            for (let offset = 0; offset < item.data.length; offset += chunkSize) {
              if (characteristic !== activeCharacteristic() || !this.isConnected()) throw new Error("BLE transport is not connected.");
              await characteristic.writeValue(item.data.slice(offset, offset + chunkSize));
            }
          } else {
            await characteristic.writeValue(item.data.buffer as ArrayBuffer);
          }
          this.lastWriteAt = performance.now();
          item.resolve();
        } catch (error) {
          if (item.channel === "app") logBle("debug", "product.write_failed", { code: bleErrorCode(error) });
          else console.error("[BLE Transport] Characteristic write failed", error);
          item.reject(
            error instanceof Error ? error : new Error("BLE write failed."),
          );
        }
      }
    } finally {
      this.isWriting = false;
    }
  }

  private handleNotification = (event: Event): void => {
    const characteristic =
      event.target as unknown as BluetoothRemoteGATTCharacteristic | null;

    if (!characteristic?.value) return;

    const diagnostics = this.connectionDiagnostics;
    diagnostics.rxNotifications++;
    diagnostics.rxBytes += characteristic.value.byteLength;
    if (diagnostics.rxNotifications === 1) logBle("debug", "product.first_notification", this.getConnectionDiagnostics());
    this.lineReader.push(characteristic.value, this.emitLine, code => {
      logBle("debug", "frame.rejected", { ...this.getConnectionDiagnostics(), code });
    });
  };

  private emitLine = (line: string): void => {
    const trimmed = line.trim();
    if (!trimmed) return;
    this.connectionDiagnostics.rxLines++;
    for (const subscriber of this.messageSubscribers) {
      try {
        subscriber(trimmed);
      } catch (err) {
        logBle("warn", "product.listener_failed", { code: bleErrorCode(err) });
      }
    }
  };

  private handleVmNotification = (event: Event): void => {
    const characteristic =
      event.target as unknown as BluetoothRemoteGATTCharacteristic | null;

    if (!characteristic?.value) return;

    const { buffer, byteOffset, byteLength } = characteristic.value;
    const data = new Uint8Array(buffer.slice(byteOffset, byteOffset + byteLength));
    for (const subscriber of this.vmSubscribers) {
      try {
        subscriber(data);
      } catch (err) {
        console.error("[BLE Transport] Error in VM subscriber:", err);
      }
    }
  };

  private handleDisconnect = (event: Event): void => {
    if (event.target !== this.device || this.isConnected()) return;
    logBle("debug", "gatt.disconnected", this.getConnectionDiagnostics());
    this.cleanup();
    this.notifyConnectionState(false);
  };

  private notifyConnectionState(connected: boolean): void {
    for (const subscriber of this.connectionSubscribers) {
      try {
        subscriber(connected);
      } catch (err) {
        logBle("warn", "link.listener_failed", { code: bleErrorCode(err) });
      }
    }
  }

  private cleanup(): void {
    this.connectionEpoch++;
    if (this.txCharacteristic) {
      this.txCharacteristic.removeEventListener(
        "characteristicvaluechanged",
        this.handleNotification,
      );
    }

    if (this.vmTxCharacteristic) {
      this.vmTxCharacteristic.removeEventListener(
        "characteristicvaluechanged",
        this.handleVmNotification,
      );
    }

    if (this.device) {
      this.device.removeEventListener(
        "gattserverdisconnected",
        this.handleDisconnect,
      );
    }

    this.rxCharacteristic = null;
    this.txCharacteristic = null;
    this.vmRxCharacteristic = null;
    this.vmTxCharacteristic = null;
    this.device = null;
    this.lineReader.reset();

    const disconnectError = new Error("BLE transport disconnected.");
    for (const write of this.writeQueue) {
      write.reject(disconnectError);
    }
    this.writeQueue = [];
  }
}
