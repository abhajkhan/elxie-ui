"use client";

import { useState, useSyncExternalStore } from "react";
import { Bluetooth, Heart } from "lucide-react";
import { useBleConnection } from "@/context/BleContext";
import { ElxieRobot } from "../ui/ElxieRobot";
import BatteryIndicators from "../ui/BatteryIndicators";
import { ProgressBar, StatusPill } from "../ui/primitives";
import { Modal } from "../ui/Modal";
import styles from "./RobotCard.module.css";
import { getServerTrustLevel, getTrustLevel, subscribeTrustLevel } from "@/lib/progressStore";

function petExpression(connected: boolean, trust: number) {
  if (!connected) return { label: "Resting", tip: "Connect your robot when you are ready to play." };
  if (trust <= 20) return { label: "Quiet", tip: "Try a gentle touch or explore a game together." };
  if (trust <= 40) return { label: "Curious", tip: "Explore a mission or take a free ride." };
  if (trust <= 60) return { label: "Happy", tip: "What would you like to explore next?" };
  if (trust <= 80) return { label: "Excited", tip: "Try a new challenge whenever you like." };
  return { label: "Cheerful", tip: "Explore a mission, build a program or take a break." };
}

function Hello() {
  return <span className={styles.hello} aria-hidden="true">
    <svg viewBox="0 0 180 50" fill="currentColor">
      <path d="M4 29H15 M9 18L16 21 M9 40L16 37 M176 29H165 M171 18L164 21 M171 40L164 37"
        stroke="#ff9700" strokeWidth="6" strokeLinecap="round" />
      <path d="M42 45C17 45 17 14 40 12Q49 0 65 6Q80 -3 93 5Q110 -3 123 9Q133 6 141 12C167 14 163 46 140 46Q127 51 114 43Q96 49 84 43Q73 48 61 44Q51 50 42 45Z"
        stroke="#ffcc74" strokeWidth="2" />
    </svg>
    <strong>Hello!</strong>
  </span>;
}

export default function RobotCard() {
  const { status } = useBleConnection();
  const connected = status === "connected";
  const trust = useSyncExternalStore(subscribeTrustLevel, getTrustLevel, getServerTrustLevel);
  const [dialog, setDialog] = useState<"pet" | "trust" | "battery" | null>(null);
  const mood = petExpression(connected, trust);
  const close = () => setDialog(null);
  const connection = connected ? "Robot connected" : status === "connecting" ? "Connecting…" : "Robot offline";

  return <section className={styles.card} aria-label="Meet ELXIE">
    <div className={styles.ring}>
      <button type="button" className={styles.face} aria-label="Fullscreen robot face" aria-haspopup="dialog"
        onClick={() => setDialog("pet")}>
        <Hello />
        <ElxieRobot floating size={340} className={styles.robot} />
      </button>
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
    </div>

    {dialog === "battery" && <Modal title="Battery levels" onClose={close}>
      <StatusPill tone={connected ? "success" : "neutral"} icon={<Bluetooth />}>{connection}</StatusPill>
      <BatteryIndicators />
    </Modal>}
    {dialog === "trust" && <Modal title="Robot trust" onClose={close}>
      <ProgressBar label="Trust level" value={trust} />
      <p>This is ELXIE’s in-app play indicator. It is not a score of how good a friend you are.</p>
      <p className="elxie-caption">You can interact using the touch sensor or explore challenges. Play at your own pace.</p>
    </Modal>}
    {dialog === "pet" && <Modal title="ELXIE" fullscreen onClose={close}>
      <div className="elxie-pet-fullscreen">
        <div className="elxie-pet-face"><ElxieRobot floating size={192} alt="ELXIE robot" className="elxie-pet-image" /></div>
        <h2 className="elxie-title">{mood.label}</h2>
        <p>{mood.tip}</p>
      </div>
    </Modal>}
  </section>;
}
