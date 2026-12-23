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
  const remoteAvailable = rideState.remoteConnected === true;
  const title = acquiring ? "Switch to the app joystick?"
    : remoteAvailable ? "Switch back to the remote?" : "Release app control?";

  async function confirm() {
    if (await confirmControl(target)) onConfirmed?.();
  }

  function cancel() {
    if (!rideState.busy) onCancel();
  }

  return <Modal title={title} onClose={cancel}>
    <p className="elxie-body">{acquiring
      ? "The app joystick will control ELXIE. The remote will be inactive until you give control back."
      : remoteAvailable
        ? "The app joystick will turn off. ELXIE will return to idle and the connected remote can take control."
        : "ELXIE will release app control and return to idle."}</p>
    {rideState.error && <p role="alert">{rideState.error}</p>}
    <Button fullWidth disabled={rideState.busy} onClick={confirm}>
      {acquiring ? "Use app joystick" : remoteAvailable ? "Switch to remote" : "Release app control"}
    </Button>
    <Button fullWidth variant="outline" disabled={rideState.busy} onClick={cancel}>
      {acquiring ? "Not now" : rideState.exited ? "Decide later" : "Stay on joystick"}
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
  const { rideState, leaveRide } = useBleControls();
  useEffect(() => {
    const hide = () => { if (document.hidden) leaveRide(); };
    window.addEventListener("pagehide", leaveRide);
    document.addEventListener("visibilitychange", hide);
    return () => {
      window.removeEventListener("pagehide", leaveRide);
      document.removeEventListener("visibilitychange", hide);
      leaveRide();
    };
  }, [leaveRide]);
  const router = useRouter();
  if (onRidePage || !rideState.driving) return null;
  return <ControlPrompt target="remote" onCancel={() => router.push("/rc-mode")} />;
}
