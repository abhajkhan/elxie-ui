"use client";

import { useLayoutEffect, useState } from "react";
import { useRouter } from "next/navigation";
import SubPageHeader from "@/components/SubPageHeader";
import ControlPanel from "@/components/ControlPanel";
import { ControlPrompt, EntryPrompt } from "@/components/ride/ControlPrompt";
import { useBleControls } from "@/context/BleContext";
import styles from "./ride.module.css";

export default function RcModePage() {
  const router = useRouter();
  const { status, rideState, pauseForExit } = useBleControls();
  const [exit, setExit] = useState<"none" | "asking" | "returning">("none");
  const canAsk = status === "connected" && rideState.enabled && !rideState.busy;

  useLayoutEffect(() => () => pauseForExit(), [pauseForExit]);

  if (exit === "asking" && !rideState.driving) setExit("none");

  function returnHome() {
    setExit("returning");
    router.replace("/");
  }

  function askToLeave() {
    pauseForExit();
    setExit("asking");
  }

  return <main className={`elxie-page ${styles.page}`}>
    <SubPageHeader title="Free ride" subtitle="Robot controller" backHref="/"
      onBack={rideState.driving ? askToLeave : undefined} />
    <div className="elxie-ride-content elxie-stack">
      <ControlPanel mode="free-ride" appearance="companion" />
    </div>
    {canAsk && !rideState.driving && exit === "none" && <EntryPrompt />}
    {canAsk && rideState.driving && exit === "asking" && <ControlPrompt target="remote"
      onCancel={() => setExit("none")} onConfirmed={returnHome} />}
  </main>;
}
