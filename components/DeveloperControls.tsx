"use client";

import { useCallback, useReducer, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { Activity, FlaskConical, Gamepad2, LockOpen, Play, RotateCcw, Timer, Undo2 } from "lucide-react";
import { chapters, trailStops } from "@/data/adventures";
import { chapterTrailEnd, simulateTrail, supportsDeveloperControls, type TrailAction } from "@/lib/ui/developerControls";
import { Controls } from "./DeveloperSlots";
import LoginGreeting from "./LoginGreeting";
import { Button } from "./ui/primitives";
import { Modal } from "./ui/Modal";
import styles from "./DeveloperControls.module.css";

export function DeveloperTools({ children }: { children: ReactNode }) {
  const [visited, setVisited] = useState(false);
  const [trail, change] = useReducer(simulateTrail, []);
  const [ride, setRide] = useState<RideFlags>({ withoutRobot: false, unlocked: false, mock: false });
  const path = usePathname();
  const launcher = (visited || path === "/adventure") && supportsDeveloperControls(path)
    ? <Panel key={path} trail={trail} change={change} ride={ride} setRide={setRide} /> : null;
  return <Controls.Provider value={{ launcher, setVisited, trail, rideWithoutRobot: ride.withoutRobot, rideUnlocked: ride.unlocked, rideMock: ride.mock }}>
    {children}
  </Controls.Provider>;
}

type RideFlags = { withoutRobot: boolean; unlocked: boolean; mock: boolean };

function Panel({ trail, change, ride, setRide }: {
  trail: readonly number[];
  change: (action: TrailAction) => void;
  ride: RideFlags;
  setRide: (update: (flags: RideFlags) => RideFlags) => void;
}) {
  const toggle = (flag: keyof RideFlags) => setRide(flags => ({ ...flags, [flag]: !flags[flag] }));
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
      <Button variant="outline" icon={<Undo2 />} disabled={!trail.length} onClick={() => change("back")}>
        {current ? `Back one stop · close ${current.id ?? current.name}` : "Nothing to undo"}
      </Button>
      <div role="group" aria-label="Unlock every mission in a chapter" className="elxie-stack">
        {chapters.map(chapter => {
          const done = trail.length >= chapterTrailEnd(chapter.number);
          return <Button key={chapter.number} variant="outline" icon={<LockOpen />} disabled={done}
            onClick={() => { change({ chapter: chapter.number }); setOpen(false); }}>
            {done ? `Chapter ${chapter.number} unlocked` : `Unlock all of Chapter ${chapter.number} · ${chapter.title}`}
          </Button>;
        })}
      </div>
      <Button variant="outline" icon={<RotateCcw />} onClick={() => { change("reset"); setOpen(false); }}>
        Lock all stops
      </Button>
      <p className="elxie-caption">Test progress appears on Home, Adventure and Journal. The trail opens in order, so unlocking a chapter also opens the chapters before it, without stars. Refresh to clear it.</p>
      <h3 className="elxie-section-title">Free ride</h3>
      <Button variant={ride.withoutRobot ? "primary" : "outline"} icon={<Gamepad2 />} aria-pressed={ride.withoutRobot}
        onClick={() => toggle("withoutRobot")}>
        {ride.withoutRobot ? "Open without robot: on" : "Open without robot: off"}
      </Button>
      <Button variant={ride.unlocked ? "primary" : "outline"} icon={<LockOpen />} aria-pressed={ride.unlocked}
        onClick={() => toggle("unlocked")}>
        {ride.unlocked ? "Unlock controls: on" : "Unlock controls: off"}
      </Button>
      <Button variant={ride.mock ? "primary" : "outline"} icon={<Activity />} aria-pressed={ride.mock}
        onClick={() => toggle("mock")}>
        {ride.mock ? "Run mock readings: on" : "Run mock readings: off"}
      </Button>
      <p className="elxie-caption">Mock readings simulate steering, heading, distance and obstacles. Watch ELXIE wiggle and show a sudden-motion thought bubble three seconds into each loop. With no robot connected, unlocked controls only move ELXIE on screen.</p>
      <h3 className="elxie-section-title">Login greeting</h3>
      <Button icon={<Play />} onClick={() => setSpeed(1)}>Play greeting</Button>
      <Button variant="outline" icon={<Timer />} onClick={() => setSpeed(0.5)}>Play at ½ speed</Button>
    </Modal>}
    {speed !== null && <LoginGreeting playbackRate={speed} onDismiss={finishPreview} />}
  </>;
}
