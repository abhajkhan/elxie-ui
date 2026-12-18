import assert from "node:assert/strict";
import test from "node:test";
import { ProtocolClient } from "./protocolClient";
import { BleTransport } from "./transport";

class FreeRideTransport extends BleTransport {
  sent: Record<string, unknown>[] = [];
  private receive?: (message: string) => void;

  override subscribeToMessages(handler: (message: string) => void) {
    this.receive = handler;
    return () => { this.receive = undefined; };
  }

  override async write(data: string | Uint8Array) {
    assert.equal(typeof data, "string");
    this.sent.push(JSON.parse(data as string));
  }

  respond(fields: Record<string, unknown>) {
    this.receive?.(JSON.stringify({ v: 1, type: "res", id: this.sent[0].id, ...fields }));
  }
}

test("Free Ride sends a named product command and accepts the correlated RC state", async () => {
  const transport = new FreeRideTransport();
  const pending = new ProtocolClient(transport).startFreeRide();
  const { id, ...message } = transport.sent[0];
  assert.equal(typeof id, "string");
  assert.deepEqual(message, { v: 1, type: "cmd", name: "activity.startFreeRide", data: {} });
  transport.respond({ ok: true, data: { state: "RC" } });
  await pending;
});

test("Free Ride surfaces a correlated rejection", async () => {
  const transport = new FreeRideTransport();
  const pending = new ProtocolClient(transport).startFreeRide();
  transport.respond({ ok: false, error: { code: "BUSY", retryable: false } });
  await assert.rejects(pending, /BUSY/);
});
