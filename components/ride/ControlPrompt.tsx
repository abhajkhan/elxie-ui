"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useBleControls } from "@/context/BleContext";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/primitives";

export function ControlPrompt({ target, onCancel, onConfirmed }: {
  target: "app" | "remote";
  onCancel: () => void;
  onConfirmed?: () => void;
}) {
  const { rideState, confirmControl } = useBleControls();
  const acquiring = target === "app";
  const remoteAbsent = rideState.remoteConnected === false;
  const title = acquiring ? "Switch to the app joystick?"
    : remoteAbsent ? "Release app control?" : "Switch back to the remote?";

  async function confirm() {
    if (await confirmControl(target)) onConfirmed?.();
  }

  return <Modal title={title} onClose={onCancel}>
    <p className="elxie-body">{acquiring
      ? "The app joystick will control ELXIE. The remote will be inactive until you give control back."
      : remoteAbsent
        ? "The remote is disconnected. ELXIE will return to idle and wait for the remote."
        : "The app joystick will turn off. ELXIE will return to idle and the connected remote can take control."}</p>
    {rideState.error && <p role="alert">{rideState.error}</p>}
    <Button fullWidth disabled={rideState.busy} onClick={confirm}>
      {acquiring ? "Use app joystick" : remoteAbsent ? "Release and leave" : "Switch to remote"}
    </Button>
    <Button fullWidth variant="outline" onClick={onCancel}>
      {acquiring ? "Not now" : "Stay on joystick"}
    </Button>
  </Modal>;
}

export function EntryPrompt() {
  const [dismissed, setDismissed] = useState(false);
  return dismissed ? null : <ControlPrompt target="app" onCancel={() => setDismissed(true)} />;
}

// Browser Back and tab navigation can bypass the page header. Keep the
// decision available in the shared shell while the robot is stopped.
export function ReturnControlPrompt({ onRidePage }: { onRidePage: boolean }) {
  const { rideState, leave } = useBleControls();
  useEffect(() => {
    const hide = () => { if (document.hidden) leave(); };
    window.addEventListener("pagehide", leave);
    document.addEventListener("visibilitychange", hide);
    return () => {
      window.removeEventListener("pagehide", leave);
      document.removeEventListener("visibilitychange", hide);
      leave();
    };
  }, [leave]);
  const router = useRouter();
  if (onRidePage || !rideState.driving) return null;
  return <ControlPrompt target="remote" onCancel={() => router.push("/rc-mode")} />;
}
