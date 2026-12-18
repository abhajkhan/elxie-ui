"use client";

import { useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import Image from "next/image";
import { Pacifico } from "next/font/google";
import { Bluetooth, BluetoothConnected, BluetoothOff, Heart, LoaderCircle } from "lucide-react";
import { useBleConnection } from "@/context/BleContext";
import { ElxieRobot } from "../ui/ElxieRobot";
import BatteryIndicators from "../ui/BatteryIndicators";
import { ProgressBar, StatusPill } from "../ui/primitives";
import { Modal } from "../ui/Modal";
import styles from "./RobotCard.module.css";
import { getServerTrustLevel, getTrustLevel, subscribeTrustLevel } from "@/lib/progressStore";

const script = Pacifico({ weight: "400", subsets: ["latin"], display: "swap" });

function Hello() {
  return <span className={styles.hello} aria-hidden="true">
    <svg viewBox="0 0 180 50" fill="currentColor">
      <path d="M4 29H15 M9 18L16 21 M9 40L16 37 M176 29H165 M171 18L164 21 M171 40L164 37"
        stroke="#ff9700" strokeWidth="6" strokeLinecap="round" />
    </svg>
    <strong>Hello!</strong>
  </span>;
}

/** Four .57s swings, as in the login greeting. */
const WAVE_MS = 2400;

export default function RobotCard({ children }: { children: ReactNode }) {
  const { status, deviceName, openModal } = useBleConnection();
  const connected = status === "connected";
  const trust = useSyncExternalStore(subscribeTrustLevel, getTrustLevel, getServerTrustLevel);
  const [dialog, setDialog] = useState<"trust" | "battery" | "link" | null>(null);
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
    <div className={`elxie-content elxie-stack ${styles.profile}`}>{children}</div>
    <div className={styles.stage}>
      <div className={styles.ring}>
        <button type="button" className={styles.face} aria-label="Wave hello to ELXIE"
          onClick={() => setWave(count => count + 1)}>
          <Hello />
          <span className={`${styles.avatar} elxie-robot-float`}>
            <ElxieRobot size={340} className={styles.robot} />
            {wave > 0 && <Image key={wave} className={styles.hand} src="/brand/elxie-wave.svg" alt="" width={72} height={72} unoptimized />}
          </span>
          <span className={styles.intro}>Hello, I am ELXIE!</span>
        </button>
        <span className={`${styles.name} ${script.className}`} aria-hidden="true">ELXIE</span>
        <button type="button" className={styles.battery} aria-label="Robot and remote battery levels"
          aria-haspopup="dialog" onClick={() => setDialog("battery")}>
          <svg viewBox="0 0 44 28" fill="none" aria-hidden="true">
            <rect x="2" y="3" width="35" height="22" rx="3" stroke="currentColor" strokeWidth="3"/>
            <path d="M38 10H42V18H38" stroke="currentColor" strokeWidth="3" strokeLinejoin="round"/>
            <path d="M22 6L12 15H18L16 22L27 12H21Z" fill="#16ad39"/>
          </svg>
        </button>
        <button type="button" className={styles.trust} aria-label={`Robot trust, ${trust}%`}
          aria-haspopup="dialog" onClick={() => setDialog("trust")}>
          <Heart aria-hidden="true" fill="currentColor" strokeWidth={1.5} />
        </button>
        {/* Opens the shared connection dialog or shows status; never acquires motion control. */}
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
    </Modal>}
    {dialog === "trust" && <Modal title="Robot trust" onClose={close}>
      <ProgressBar label="Trust level" value={trust} />
      <p>This is ELXIE’s in-app play indicator. It is not a score of how good a friend you are.</p>
      <p className="elxie-caption">You can interact using the touch sensor or explore challenges. Play at your own pace.</p>
    </Modal>}
  </section>;
}
