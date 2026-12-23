"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Bluetooth } from "lucide-react";
import { useBleContext } from "@/context/BleContext";
import { Button } from "@/components/ui/primitives";
import { OCCUPIED_MESSAGE } from "@/lib/domain/family";

const BLOCKS_SRC = "/elxie-blocks/index.html?embed=1";

// Window messages from the iframe (handshake + exit) and the MessagePort
// protocol used afterwards. Mirrors ElxLink.AppBridge in public/elxie-blocks/js/link.js.
type FrameMessage = { type: "elxie-blocks:ready" } | { type: "elxie-blocks:exit" };
type PortRequest = { t: "write"; id: number; bytes: Uint8Array } | { t: "reconnect" };
type BridgeState = {
  t: "state"; connected: boolean; vm: boolean; name: string | null;
  phase: "connecting" | "connected" | "disconnected";
  child: string | null;
};

/**
 * Hosts the standalone Elxie Blocks editor and lends it the app's BLE
 * connection: VM frames go over the shared GATT link via `vmChannel`, so the
 * robot stays connected for the games while Blocks is open.
 */
export default function ElxieBlocksFrame() {
  const router = useRouter();
  const { status, vmChannel, deviceName, connect, disconnect, openModal, selectionKind, activeChildName } = useBleContext();
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const portRef = useRef<MessagePort | null>(null);

  // The editor opens only over a link this account owns. Once open it stays mounted through a
  // dropped link (so Reconnect works) and closes again if the robot turns out to belong to someone else.
  const [entered, setEntered] = useState(false);
  if (!entered && status === "connected" && selectionKind === "matched") setEntered(true);
  else if (entered && status === "connected" && (selectionKind === "unmatched" || selectionKind === "none")) setEntered(false);

  const stateRef = useRef<BridgeState>({ t: "state", connected: false, vm: false, name: null, phase: "disconnected", child: null });
  const vmRef = useRef(vmChannel);
  const connectRef = useRef(connect);
  const ownedRef = useRef(false);

  useEffect(() => {
    vmRef.current = vmChannel;
    connectRef.current = connect;
    ownedRef.current = selectionKind === "matched";
    stateRef.current = { t: "state", connected: status === "connected", vm: vmChannel !== null, name: deviceName, phase: status, child: activeChildName };
    portRef.current?.postMessage(stateRef.current);
  }, [status, vmChannel, deviceName, connect, selectionKind, activeChildName]);

  useEffect(() => {
    if (!vmChannel) return;
    return vmChannel.subscribe((bytes) => portRef.current?.postMessage({ t: "data", bytes }));
  }, [vmChannel]);

  useEffect(() => {
    const onMessage = (event: MessageEvent<FrameMessage>) => {
      if (event.origin !== window.location.origin || event.source !== iframeRef.current?.contentWindow) return;

      if (event.data?.type === "elxie-blocks:exit") {
        router.push(new URLSearchParams(window.location.search).get("from") === "programs" ? "/programs" : "/playground");
        return;
      }
      if (event.data?.type !== "elxie-blocks:ready") return;

      // Fresh channel per (re)load of the iframe.
      portRef.current?.close();
      const channel = new MessageChannel();
      portRef.current = channel.port1;
      channel.port1.onmessage = ({ data }: MessageEvent<PortRequest>) => {
        // The editor asks the app to bring its own Bluetooth link back; the app's gate shows any error.
        if (data?.t === "reconnect") {
          void connectRef.current().catch(() => {});
          return;
        }
        if (data?.t !== "write") return;
        const vm = vmRef.current;
        // Only a child of this account may use the editor. A stop (command 0x14) always goes through.
        const isStop = data.bytes[2] === 0x14;
        const pending = vm && (ownedRef.current || isStop) ? vm.write(data.bytes) : Promise.reject(new Error(vm ? "This Elxie belongs to another profile" : "Elxie is not connected"));
        pending
          .then(() => channel.port1.postMessage({ t: "written", id: data.id }))
          .catch((error: unknown) =>
            channel.port1.postMessage({
              t: "written",
              id: data.id,
              error: error instanceof Error ? error.message : String(error),
            })
          );
      };
      iframeRef.current?.contentWindow?.postMessage({ type: "elxie-blocks:bridge" }, window.location.origin, [channel.port2]);
      channel.port1.postMessage(stateRef.current);
    };

    window.addEventListener("message", onMessage);
    return () => {
      window.removeEventListener("message", onMessage);
      portRef.current?.close();
      portRef.current = null;
    };
  }, [router]);

  if (!entered) {
    const occupied = status === "connected" && selectionKind === "unmatched";
    const waiting = status === "connecting" || (status === "connected" && selectionKind === "unknown");
    const goBack = () => router.push(new URLSearchParams(window.location.search).get("from") === "programs" ? "/programs" : "/playground");
    return (
      <main className="elxie-theme elxie-screen">
        <div className="elxie-stack">
          <h1 className="elxie-title">Programs</h1>
          <p role="status">
            {occupied ? OCCUPIED_MESSAGE
              : waiting ? "Checking your ELXIE…"
              : status === "connected" ? "Select a child on ELXIE to open Programs."
              : "Connect your ELXIE in the app to open Programs."}
          </p>
          {status === "disconnected" && <Button icon={<Bluetooth />} onClick={openModal}>Connect ELXIE</Button>}
          {occupied && <Button icon={<Bluetooth />} onClick={disconnect}>Disconnect ELXIE</Button>}
          <Button variant="outline" onClick={goBack}>Back</Button>
        </div>
      </main>
    );
  }

  return (
    <main className="fixed inset-0 h-dvh w-full bg-[#F2F3F7]">
      <iframe
        ref={iframeRef}
        src={BLOCKS_SRC}
        title="Elxie Blocks"
        allow="bluetooth; serial"
        className="h-full w-full border-0"
      />
    </main>
  );
}
