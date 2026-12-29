"use client";

import { useEffect, useId, useState, type ReactNode } from "react";
import Image from "next/image";
import { Bluetooth, BluetoothConnected, BluetoothOff, LoaderCircle, Unplug } from "lucide-react";
import { useBleConnection } from "@/context/BleContext";
import { ElxieRobot } from "../ui/ElxieRobot";
import BatteryIndicators from "../ui/BatteryIndicators";
import { Button, ProgressBar, StatusPill } from "../ui/primitives";
import { Modal } from "../ui/Modal";
import styles from "./RobotCard.module.css";

/** Four .57s swings, as in the login greeting. */
const WAVE_MS = 2400;
const HEART_PATH = "M16 27 C16 27 2 18 2 9.5 C2 5.36 5.36 2 9.5 2 C12.04 2 14.28 3.28 16 5.34 C17.72 3.28 19.96 2 22.5 2 C26.64 2 30 5.36 30 9.5 C30 18 16 27 16 27Z";

function TrustHeart({ score }: { score: number | null | undefined }) {
  const clip = useId();
  const height = (score ?? 0) / 4;
  const color = (score ?? 0) >= 67 ? "#35e59a" : (score ?? 0) >= 34 ? "#ffc857" : "#ff4d67";

  return <svg viewBox="0 0 32 30" aria-hidden="true">
    <defs><clipPath id={clip}><rect x="0" y={27 - height} width="32" height={height} /></clipPath></defs>
    <path d={HEART_PATH} fill={color} clipPath={`url(#${clip})`} />
    <path d={HEART_PATH} fill="none" stroke="#3b82f6" strokeWidth={1.5} />
  </svg>;
}

export default function RobotCard({ children, messages }: { children: ReactNode; messages: ReactNode }) {
  const { status, deviceName, companion, selectionKind, openModal, disconnect } = useBleConnection();
  const connected = status === "connected";
  const trust = connected && selectionKind === "matched" ? companion?.companion.petScore : undefined;
  const [dialog, setDialog] = useState<"battery" | "link" | "trust" | null>(null);
  // Each tap restarts the greeting wave; 0 means ELXIE is not waving.
  const [wave, setWave] = useState(0);
  useEffect(() => {
    if (!wave) return;
    const timer = window.setTimeout(() => setWave(0), WAVE_MS);
    return () => window.clearTimeout(timer);
  }, [wave]);
  const close = () => setDialog(null);
  const connection = connected ? "Robot connected" : status === "connecting" ? "Connecting…" : "Robot offline";

  return <section className={styles.card} aria-label="Meet ELXIE">
    <div className={styles.scenery} aria-hidden="true" />
    <div className={`elxie-content elxie-stack ${styles.profile}`}>{children}</div>
    <div className={styles.stage}>
      <div className={styles.ring}>
        <button type="button" className={styles.face} aria-label="Wave hello to ELXIE"
          onClick={() => setWave(count => count + 1)}>
          <Image className={styles.name} src="/brand/home-elxie-script.webp" alt="" width={539} height={152} unoptimized />
          <span className={`${styles.avatar} elxie-robot-float`}>
            <ElxieRobot size={340} className={styles.robot} />
            {wave > 0 && <Image key={wave} className={styles.hand} src="/brand/elxie-wave.svg" alt="" width={72} height={72} unoptimized />}
          </span>
          <span className={styles.intro}>Hello, I am ELXIE!</span>
        </button>
      </div>
      <div className={styles.controls}>
        <button type="button" className={styles.battery} aria-label="Robot and remote battery levels"
          aria-haspopup="dialog" onClick={() => setDialog("battery")}>
          <svg viewBox="0 0 44 28" fill="none" aria-hidden="true">
            <rect x="2" y="3" width="35" height="22" rx="3" stroke="currentColor" strokeWidth="3"/>
            <path d="M38 10H42V18H38" stroke="currentColor" strokeWidth="3" strokeLinejoin="round"/>
            <path d="M22 6L12 15H18L16 22L27 12H21Z" fill="#16ad39"/>
          </svg>
        </button>
        <button type="button" className={styles.trust} aria-label={trust == null ? "Robot trust" : `Robot trust, ${trust}%`}
          title="Trust" aria-haspopup="dialog" onClick={() => setDialog("trust")}>
          <TrustHeart score={trust} />
        </button>
        <button type="button" className={styles.link} data-status={status} aria-label={connected ? "Robot connected" : status === "connecting" ? "Connecting to robot" : "Connect robot"}
          aria-haspopup="dialog" onClick={() => connected ? setDialog("link") : openModal()}>
          {connected ? <BluetoothConnected aria-hidden="true" strokeWidth={2.5} />
            : status === "connecting" ? <LoaderCircle aria-hidden="true" strokeWidth={2.5} className="animate-spin" />
            : <BluetoothOff aria-hidden="true" strokeWidth={2.5} />}
        </button>
      </div>
    </div>

    {dialog === "battery" && <Modal title="Battery levels" onClose={close}>
      <StatusPill tone={connected ? "success" : "neutral"} icon={<Bluetooth />}>{connection}</StatusPill>
      <BatteryIndicators />
    </Modal>}
    {dialog === "link" && <Modal title="Robot connection" onClose={close}>
      <StatusPill tone={connected ? "success" : "neutral"} icon={<Bluetooth />}>{connection}</StatusPill>
      {deviceName && <p>Connected to {deviceName}.</p>}
      {connected && <Button variant="outline" fullWidth icon={<Unplug />} onClick={() => { disconnect(); close(); }}>Disconnect robot</Button>}
    </Modal>}
    {dialog === "trust" && <Modal title="Robot trust" onClose={close}>
      {trust == null ? <p role="status">{connected
        ? "Trust level is unavailable for this profile."
        : "Connect ELXIE to check your trust level."}</p> : <ProgressBar label="Trust level" value={trust} />}
      <p>Trust is ELXIE’s play indicator. Pet ELXIE by holding the touch sensor while the robot is idle.</p>
      {messages && <details className={styles.progressDetails}>
        <summary>Messages and mission progress</summary>
        <div className="elxie-stack">{messages}</div>
      </details>}
    </Modal>}
  </section>;
}
