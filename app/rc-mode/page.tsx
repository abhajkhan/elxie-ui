"use client";

import { useLayoutEffect, useState } from "react";
import { useRouter } from "next/navigation";
import SubPageHeader from "@/components/SubPageHeader";
import ControlPanel from "@/features/controls/ControlPanel";
import { ControlPrompt, EntryPrompt } from "@/components/ride/ControlPrompt";
import { useBleControls } from "@/context/BleContext";
import styles from "./ride.module.css";

export default function RcModePage() {
  const router = useRouter();
  const { status, rideState, pauseForExit, openRidePage, closeRidePage, resumeRide, leaveRide } = useBleControls();
  const [exit, setExit] = useState<"none" | "stopping" | "asking" | "returning">("none");
  const canAsk = status === "connected" && rideState.enabled;

  useLayoutEffect(() => {
    openRidePage();
    resumeRide();
    return () => {
      leaveRide();
      closeRidePage();
    };
  }, [openRidePage, closeRidePage, leaveRide, resumeRide]);

  if (exit === "asking" && !rideState.driving && !rideState.busy) setExit("none");

  function returnHome() {
    setExit("returning");
    router.replace("/");
  }

  async function askToLeave() {
    if (exit !== "none") return;
    setExit("stopping");
    await pauseForExit();
    setExit("asking");
  }

  function stay() {
    resumeRide();
    setExit("none");
  }

  return <main className={`elxie-page elxie-sky-bg ${styles.page}`}>
    <SubPageHeader title="Free ride" subtitle="Robot controller" backHref="/"
      onBack={rideState.driving ? () => { void askToLeave(); } : undefined} />
    <div className="elxie-ride-content elxie-stack">
      <ControlPanel />
    </div>
    {canAsk && !rideState.driving && exit === "none" && <EntryPrompt />}
    {canAsk && (exit === "asking" || rideState.exited) && (rideState.driving || rideState.busy) &&
      <ControlPrompt target="remote" onCancel={rideState.exited ? returnHome : stay}
        onConfirmed={rideState.exited ? () => setExit("none") : returnHome} />}
  </main>;
}
