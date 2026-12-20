"use client";
import { useContext, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Bluetooth, LoaderCircle, X } from "lucide-react";
import { useBleConnection } from "@/context/BleContext";
import { CompanionAuthorizationUnavailable } from "@/lib/ble/deviceState";
import { LoginGreetingActive } from "./LoginSession";
import { ElxieRobot } from "@/components/ui/ElxieRobot";
import { Button, IconButton } from "@/components/ui/primitives";
const subscribe = () => () => {};
const getSupport = () => window.isSecureContext && "bluetooth" in navigator;
const getServerSupport = () => false;

function ConnectionDialog({ close, connect, connecting, lost }: { close: () => void; connect: () => Promise<void>; connecting: boolean; lost: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  const supported = useSyncExternalStore(subscribe, getSupport, getServerSupport);
  const [error, setError] = useState("");
  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
    return () => { if (dialog?.open) dialog.close(); };
  }, []);
  return <dialog ref={ref} className="elxie-theme elxie-connection-dialog" aria-labelledby="elxie-connect-title" onCancel={event => { event.preventDefault(); close(); }}>
    <div className="elxie-stack">
      <div className="elxie-row" style={{ justifyContent: "space-between" }}>
        <ElxieRobot size={64} /><IconButton label="Close connection dialog" icon={<X />} onClick={close} />
      </div>
      <h2 id="elxie-connect-title" className="elxie-title">Connect ELXIE</h2>
      <p>{lost ? "Your robot disconnected. Reconnect before driving." : "Turn on your robot and keep it nearby."}</p>
      {!supported && <p className="elxie-caption" role="status">Bluetooth control is not available in this browser. Try Chrome on a compatible Android phone over HTTPS.</p>}
      {error && <p role="alert" style={{ color: "var(--elxie-danger)" }}>{error}</p>}
      <Button fullWidth disabled={!supported || connecting} icon={connecting ? <LoaderCircle className="animate-spin" /> : <Bluetooth />} onClick={() => {
        setError("");
        void connect().catch(error => setError(error instanceof CompanionAuthorizationUnavailable
          ? error.message : "Could not connect. Check that ELXIE is on and try again."));
      }}>{connecting ? "Connecting…" : "Connect robot"}</Button>
      <Button fullWidth variant="outline" onClick={close}>Explore without robot</Button>
    </div>
  </dialog>;
}
export default function BluetoothConnectionGate() {
  const { status, connectionLost, connect, isModalOpen, closeModal } = useBleConnection();
  // Keep the request pending without opening a second native dialog over the greeting.
  const greetingActive = useContext(LoginGreetingActive);
  if (greetingActive || status === "connected" || !isModalOpen) return null;
  return <ConnectionDialog close={closeModal} connect={connect} connecting={status === "connecting"} lost={connectionLost} />;
}
