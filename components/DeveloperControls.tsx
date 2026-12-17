"use client";

import { useCallback, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { FlaskConical, Play, Timer } from "lucide-react";
import { supportsDeveloperControls } from "@/lib/ui/developerControls";
import { Controls } from "./DeveloperSlots";
import LoginGreeting from "./LoginGreeting";
import { Button } from "./ui/primitives";
import { Modal } from "./ui/Modal";
import styles from "./DeveloperControls.module.css";

export function DeveloperTools({ children }: { children: ReactNode }) {
  const [visited, setVisited] = useState(false);
  const path = usePathname();
  const launcher = visited && supportsDeveloperControls(path) ? <Panel key={path} /> : null;
  return <Controls.Provider value={{ launcher, setVisited }}>{children}</Controls.Provider>;
}

function Panel() {
  const [open, setOpen] = useState(false);
  const [speed, setSpeed] = useState<1 | 0.5 | null>(null);
  const finishPreview = useCallback(() => setSpeed(null), []);
  return <>
    <button type="button" className={styles.launcher} aria-label="Developer controls" aria-haspopup="dialog"
      aria-expanded={open} onClick={() => setOpen(true)}>
      <FlaskConical size={19} aria-hidden="true" /> DEV
    </button>
    {open && <Modal title="Developer controls" onClose={() => setOpen(false)}>
      <h3 className="elxie-section-title">Login greeting</h3>
      <Button icon={<Play />} onClick={() => setSpeed(1)}>Play greeting</Button>
      <Button variant="outline" icon={<Timer />} onClick={() => setSpeed(0.5)}>Play at ½ speed</Button>
    </Modal>}
    {speed !== null && <LoginGreeting playbackRate={speed} onDismiss={finishPreview} />}
  </>;
}
