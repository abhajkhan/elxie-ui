"use client";

import { useCallback, useReducer, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { FlaskConical, Gamepad2, LockOpen, Play, RotateCcw, Timer } from "lucide-react";
import { trailStops } from "@/data/adventures";
import { simulateTrail, supportsDeveloperControls } from "@/lib/ui/developerControls";
import { Controls } from "./DeveloperSlots";
import LoginGreeting from "./LoginGreeting";
import { Button } from "./ui/primitives";
import { Modal } from "./ui/Modal";
import styles from "./DeveloperControls.module.css";

export function DeveloperTools({ children }: { children: ReactNode }) {
  const [visited, setVisited] = useState(false);
  const [trail, change] = useReducer(simulateTrail, []);
  const [rideWithoutRobot, setRideWithoutRobot] = useState(false);
  const path = usePathname();
  const launcher = (visited || path === "/adventure") && supportsDeveloperControls(path)
    ? <Panel key={path} trail={trail} change={change} rideWithoutRobot={rideWithoutRobot} setRideWithoutRobot={setRideWithoutRobot} /> : null;
  return <Controls.Provider value={{ launcher, setVisited, trail, rideWithoutRobot }}>{children}</Controls.Provider>;
}

function Panel({ trail, change, rideWithoutRobot, setRideWithoutRobot }: {
  trail: readonly number[];
  change: (action: "next" | "reset" | number) => void;
  rideWithoutRobot: boolean;
  setRideWithoutRobot: (value: boolean) => void;
}) {
  const current = trailStops[trail.length - 1];
  const next = trailStops[trail.length];
  const [open, setOpen] = useState(false);
  const [speed, setSpeed] = useState<1 | 0.5 | null>(null);
  const finishPreview = useCallback(() => setSpeed(null), []);
  return <>
    <button type="button" className={styles.launcher} aria-label="Developer controls" aria-haspopup="dialog"
      aria-expanded={open} onClick={() => setOpen(true)}>
      <FlaskConical size={19} aria-hidden="true" /> DEV
    </button>
    {open && <Modal title="Developer controls" onClose={() => setOpen(false)}>
      <h3 className="elxie-section-title">Adventure simulation</h3>
      <p aria-live="polite">{current?.id && `${current.id} · `}{current?.name ?? "All stops locked"} ({trail.length}/{trailStops.length})</p>
      {current?.id && <div role="group" aria-label="Test stars for current mission" className="elxie-row">
        {[0, 1, 2, 3].map(value => <Button key={value} aria-pressed={trail.at(-1) === value}
          variant={trail.at(-1) === value ? "primary" : "outline"} onClick={() => change(value)}>
          {value} ★
        </Button>)}
      </div>}
      <Button icon={<LockOpen />} disabled={!next} onClick={() => { change("next"); setOpen(false); }}>
        {next ? `Unlock next · ${next.id ?? next.name}` : "All stops unlocked"}
      </Button>
      <Button variant="outline" icon={<RotateCcw />} onClick={() => { change("reset"); setOpen(false); }}>
        Lock all stops
      </Button>
      <p className="elxie-caption">Test progress appears on Home, Adventure and Journal. Refresh to clear it.</p>
      <h3 className="elxie-section-title">Free ride</h3>
      <Button variant={rideWithoutRobot ? "primary" : "outline"} icon={<Gamepad2 />} aria-pressed={rideWithoutRobot}
        onClick={() => setRideWithoutRobot(!rideWithoutRobot)}>
        {rideWithoutRobot ? "Open without robot: on" : "Open without robot: off"}
      </Button>
      <p className="elxie-caption">Opens the controller page with no robot connected. Its controls stay disabled until a robot connects.</p>
      <h3 className="elxie-section-title">Login greeting</h3>
      <Button icon={<Play />} onClick={() => setSpeed(1)}>Play greeting</Button>
      <Button variant="outline" icon={<Timer />} onClick={() => setSpeed(0.5)}>Play at ½ speed</Button>
    </Modal>}
    {speed !== null && <LoginGreeting playbackRate={speed} onDismiss={finishPreview} />}
  </>;
}
