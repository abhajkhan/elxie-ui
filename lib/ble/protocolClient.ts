"use client";

import { FreeRide } from "./freeRide";
import { helloDevice, requiresCompanionAuthorization } from "./deviceState";
import { ProductChannel } from "./productChannel";
import { BleTransport } from "./transport";
import { BleError, bleErrorCode } from "./errors";
import { logBle } from "./diagnostics";

export class ProtocolClient {
  private readonly product: ProductChannel;
  private isHandshakeDone = false;
  readonly ride: FreeRide;

  constructor(private readonly transport = new BleTransport()) {
    // One characteristic write per drive frame keeps steering latency down.
    this.product = new ProductChannel((line, current, urgent) => transport.write(line, undefined, current, urgent));
    this.ride = new FreeRide(this.product,
      process.env.NODE_ENV === "development" && process.env.NEXT_PUBLIC_ELXIE_FREE_RIDE === "true");

    transport.subscribeToMessages(line => { this.product.receiveLine(line); });
    transport.subscribeToConnectionChange(connected => {
      if (connected) return;
      this.clearSession();
      logBle("info", "link.disconnected");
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
      const hello = await helloDevice(this.product);
      logBle("info", "handshake.accepted", { major: hello.protocol.major, minor: hello.protocol.minor });
      if (requiresCompanionAuthorization(hello)) {
        throw new BleError("P3_AUTH_REQUIRED", "Companion device authorization is unavailable");
      }
      await this.ride.connect(hello.capabilities);
      if (!this.isConnected()) throw new BleError("DISCONNECTED", "Bluetooth disconnected during setup");
      this.isHandshakeDone = true;
      logBle("info", "connection.ready");
      return { name: this.transport.getDeviceName() ?? "ELXIE", firmware: hello.firmware };
    } catch (error) {
      const code = bleErrorCode(error);
      logBle(code === "NO_DEVICE_SELECTED" ? "debug" : "warn", "connection.failed", { code });
      this.disconnect();
      throw error;
    }
  }

  disconnect() {
    this.clearSession();
    this.transport.disconnect();
  }

  private clearSession() {
    this.isHandshakeDone = false;
    this.product.close();
    this.ride.disconnect();
  }
}
