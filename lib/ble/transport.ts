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
};

export class BleTransport {
  private device: BluetoothDevice | null = null;
  private rxCharacteristic: BluetoothRemoteGATTCharacteristic | null = null;
  private txCharacteristic: BluetoothRemoteGATTCharacteristic | null = null;
  private vmRxCharacteristic: BluetoothRemoteGATTCharacteristic | null = null;
  private vmTxCharacteristic: BluetoothRemoteGATTCharacteristic | null = null;

  private rxBuffer: string = "";
  private isWriting: boolean = false;
  private lastWriteAt: number = 0;
  private writeQueue: QueuedWrite[] = [];

  private messageSubscribers: Set<MessageCallback> = new Set();
  private connectionSubscribers: Set<ConnectionCallback> = new Set();
  private vmSubscribers: Set<VmDataCallback> = new Set();
  private readonly lineReader?: LineReader;

  constructor(private readonly options: TransportOptions = {}) {
    if (options.maxResponseFrameBytes) this.lineReader = new LineReader(options.maxResponseFrameBytes);
  }

  /**
   * Returns true if connected to the BLE GATT server.
   */
  isConnected(): boolean {
    return Boolean(this.device?.gatt?.connected);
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
    console.info("[BLE Transport] Starting Web Bluetooth connection", {
      requestedName: deviceName ?? BLE_DEVICE_NAME,
      serviceUuid: BLE_SERVICE_UUID,
      rxCharacteristicUuid: BLE_RX_CHARACTERISTIC_UUID,
      txCharacteristicUuid: BLE_TX_CHARACTERISTIC_UUID,
    });
    if (!navigator.bluetooth) {
      throw new Error("Web Bluetooth is not supported by this browser.");
    }

    if (this.isConnected()) {
      return;
    }

    signal?.throwIfAborted();
    this.rxBuffer = "";
    this.lineReader?.reset();

    const targetName = deviceName ?? BLE_DEVICE_NAME;

    const device = await navigator.bluetooth.requestDevice({
      filters: [{ name: targetName }],
      optionalServices: this.options.skipVm ? [BLE_SERVICE_UUID] : [BLE_SERVICE_UUID, BLE_VM_SERVICE_UUID],
    });

    signal?.throwIfAborted();
    this.device = device;
    console.info("[BLE Transport] Device selected", { name: device.name });

    if (!device.gatt) {
      throw new Error("Bluetooth GATT server is unavailable.");
    }

    const server = await device.gatt.connect();
    if (signal?.aborted) {
      server.disconnect();
      signal.throwIfAborted();
    }
    console.info("[BLE Transport] GATT server connected", { connected: server.connected });

    const service = await server.getPrimaryService(BLE_SERVICE_UUID);
    const rx = await service.getCharacteristic(BLE_RX_CHARACTERISTIC_UUID);
    const tx = await service.getCharacteristic(BLE_TX_CHARACTERISTIC_UUID);
    await tx.startNotifications();
    signal?.throwIfAborted();
    this.rxCharacteristic = rx;
    this.txCharacteristic = tx;
    this.txCharacteristic.addEventListener("characteristicvaluechanged", this.handleNotification);
    console.info("[BLE Transport] TX notifications started");

    if (!this.options.skipVm) await this.attachVmService(server);

    this.device.addEventListener(
      "gattserverdisconnected",
      this.handleDisconnect,
    );

    this.notifyConnectionState(true);
    console.info("[BLE Transport] Connection setup complete");
  }

  /**
   * Disconnect from the Web Bluetooth GATT server and cleanup resources.
   */
  disconnect(): void {
    const device = this.device;
    console.info("[BLE Transport] Local disconnect requested", {
      deviceName: device?.name,
      wasConnected: Boolean(device?.gatt?.connected),
      queuedWrites: this.writeQueue.length,
    });
    this.cleanup();

    if (device?.gatt?.connected) {
      device.gatt.disconnect();
    }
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
      console.debug("[BLE Transport] Write queued", {
        channel,
        bytes: bytes.byteLength,
        queueLength: this.writeQueue.length + 1,
      });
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

  private async attachVmService(server: BluetoothRemoteGATTServer): Promise<void> {
    try {
      const vmService = await server.getPrimaryService(BLE_VM_SERVICE_UUID);
      const vmRx = await vmService.getCharacteristic(BLE_VM_RX_CHARACTERISTIC_UUID);
      const vmTx = await vmService.getCharacteristic(BLE_VM_TX_CHARACTERISTIC_UUID);
      await vmTx.startNotifications();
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
          console.debug("[BLE Transport] Writing characteristic", { channel: item.channel, bytes: item.data.byteLength });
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
          console.debug("[BLE Transport] Characteristic write completed", { bytes: item.data.byteLength });
          item.resolve();
        } catch (error) {
          console.error("[BLE Transport] Characteristic write failed", error);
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

    if (this.lineReader) {
      this.lineReader.push(characteristic.value, this.emitLine);
      return;
    }

    const chunk = new TextDecoder().decode(characteristic.value);
    this.rxBuffer += chunk;

    if (this.rxBuffer.includes("\n") || this.rxBuffer.includes("\r")) {
      const lines = this.rxBuffer.split(/[\r\n]+/);
      // Keep trailing incomplete fragment in rxBuffer
      this.rxBuffer = lines.pop() ?? "";

      lines.forEach(this.emitLine);
    }
  };

  private emitLine = (line: string): void => {
    const trimmed = line.trim();
    if (!trimmed) return;
    if (!trimmed.includes('"telemetry"')) {
      console.info("[BLE Transport] Complete line received", trimmed);
    }
    for (const subscriber of this.messageSubscribers) {
      try {
        subscriber(trimmed);
      } catch (err) {
        console.error("[BLE Transport] Error in message subscriber:", err);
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

  private handleDisconnect = (): void => {
    console.warn("[BLE Transport] GATT server disconnected", {
      deviceName: this.device?.name,
      queuedWrites: this.writeQueue.length,
    });
    this.cleanup();
    this.notifyConnectionState(false);
  };

  private notifyConnectionState(connected: boolean): void {
    console.info("[BLE Transport] Connection state changed", {
      connected,
      subscribers: this.connectionSubscribers.size,
    });
    for (const subscriber of this.connectionSubscribers) {
      try {
        subscriber(connected);
      } catch (err) {
        console.error("[BLE Transport] Error in connection subscriber:", err);
      }
    }
  }

  private cleanup(): void {
    console.debug("[BLE Transport] Cleaning up transport", {
      deviceName: this.device?.name,
      queuedWrites: this.writeQueue.length,
    });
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
    this.rxBuffer = "";
    this.lineReader?.reset();

    const disconnectError = new Error("BLE transport disconnected.");
    for (const write of this.writeQueue) {
      write.reject(disconnectError);
    }
    this.writeQueue = [];
  }
}
