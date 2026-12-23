"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

import { Bluetooth } from "lucide-react";

import { Button } from "@/components/ui/primitives";
import { useBleContext } from "@/context/BleContext";
import BluetoothConnectionGate from "@/features/bluetooth/BluetoothConnectionGate";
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

function backPath() {
  return new URLSearchParams(window.location.search).get("from") === "programs" ? "/programs" : "/playground";
}

/**
 * Hosts the standalone Elxie Blocks editor and lends it the app's BLE
 * connection: VM frames go over the shared GATT link via `vmChannel`, so the
 * robot stays connected for the games while Blocks is open.
 */
export default function ElxieBlocksFrame() {
  const router = useRouter();
  const { status, vmChannel, deviceName, disconnect, openModal, closeModal, selectionKind, activeChildName } = useBleContext();
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const portRef = useRef<MessagePort | null>(null);
  const stateRef = useRef<BridgeState>({ t: "state", connected: false, vm: false, name: null, phase: "disconnected", child: null });
  const vmRef = useRef(vmChannel);
  const ownedRef = useRef(false);
  const [editorReady, setEditorReady] = useState(false);

  const occupied = status === "connected" && selectionKind === "unmatched";
  const needsChild = status === "connected" && selectionKind === "none";
  const blocked = occupied || needsChild;

  useEffect(() => {
    openModal();
    return closeModal;
  }, [openModal, closeModal]);

  useEffect(() => {
    vmRef.current = vmChannel;
    ownedRef.current = selectionKind === "matched";
    stateRef.current = { t: "state", connected: status === "connected", vm: ownedRef.current && vmChannel !== null, name: deviceName, phase: status, child: activeChildName };
    portRef.current?.postMessage(stateRef.current);
  }, [status, vmChannel, deviceName, selectionKind, activeChildName]);

  useEffect(() => {
    if (!vmChannel) return;
    return vmChannel.subscribe((bytes) => {
      if (ownedRef.current) portRef.current?.postMessage({ t: "data", bytes });
    });
  }, [vmChannel]);

  useEffect(() => {
    const iframe = iframeRef.current;
    if (blocked || !iframe) return;

    const onMessage = (event: MessageEvent<FrameMessage>) => {
      if (event.origin !== window.location.origin || event.source !== iframe.contentWindow) return;

      if (event.data?.type === "elxie-blocks:exit") {
        router.push(backPath());
        return;
      }
      if (event.data?.type !== "elxie-blocks:ready") return;

      // Fresh channel per (re)load of the iframe.
      portRef.current?.close();
      const channel = new MessageChannel();
      portRef.current = channel.port1;
      channel.port1.onmessage = ({ data }: MessageEvent<PortRequest>) => {
        // The dialog's button supplies the user gesture required by the Bluetooth chooser.
        if (data?.t === "reconnect") {
          openModal();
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
      iframe.contentWindow?.postMessage({ type: "elxie-blocks:bridge" }, window.location.origin, [channel.port2]);
      channel.port1.postMessage(stateRef.current);
      setEditorReady(true);
    };

    window.addEventListener("message", onMessage);
    // Start loading after the listener is in place so a cached iframe can always announce readiness.
    if (iframe.getAttribute("src") !== BLOCKS_SRC) iframe.src = BLOCKS_SRC;
    return () => {
      window.removeEventListener("message", onMessage);
      portRef.current?.close();
      portRef.current = null;
    };
  }, [blocked, openModal, router]);

  if (blocked) {
    return (
      <main className="elxie-theme elxie-screen">
        <div className="elxie-stack">
          <h1 className="elxie-title">Programs</h1>
          <p role="status">
            {occupied ? OCCUPIED_MESSAGE : "Select a child on ELXIE to open Programs."}
          </p>
          {occupied && <Button icon={<Bluetooth />} onClick={disconnect}>Disconnect ELXIE</Button>}
          <Button variant="outline" onClick={() => router.push(backPath())}>Back</Button>
        </div>
      </main>
    );
  }

  return (
    <main className="fixed inset-0 h-dvh w-full bg-[#F2F3F7]">
      <iframe
        ref={iframeRef}
        title="Elxie Blocks"
        allow="bluetooth; serial"
        className="h-full w-full border-0"
      />
      {editorReady && <BluetoothConnectionGate />}
    </main>
  );
}
