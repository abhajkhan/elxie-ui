"use client";

import { useState } from "react";
import { ArrowLeft, Bluetooth, Check, Gamepad2, Lock, Plus, Settings } from "lucide-react";
import { Button, ButtonLink, Card, IconButton, ProgressBar, SectionHeading, StatusPill } from "@/components/ui/primitives";

const palette = [
  ["Ivory", "--elxie-canvas"], ["Navy", "--elxie-ink"],
  ["Teal", "--elxie-teal"], ["Product blue", "--elxie-blue"],
  ["Coral", "--elxie-coral"], ["Amber", "--elxie-amber"],
] as const;

export default function DesignSystemPage() {
  const [progress, setProgress] = useState(40);
  const [message, setMessage] = useState("Try a sample button.");
  return <main className="elxie-theme elxie-screen">
    <div className="elxie-content elxie-stack">
      <header className="elxie-row" style={{ justifyContent: "space-between" }}>
        <ButtonLink variant="outline" href="/" icon={<ArrowLeft />}>Back</ButtonLink>
        <span className="elxie-caption">Design preview</span>
      </header>
      <div>
        <h1 className="elxie-title">ELXIE</h1>
        <p className="elxie-body">A little robot. Lots to explore.</p>
        <p className="elxie-caption">Component samples only — no robot commands are sent.</p>
      </div>
      <Card tone="teal" className="elxie-stack">
        <StatusPill tone="info" icon={<Bluetooth />}>Sample connection</StatusPill>
        <SectionHeading title="Ready to play?" description="Choose an adventure with ELXIE." />
        <Button fullWidth icon={<Gamepad2 />} onClick={() => setMessage("Play button pressed.")}>Let&apos;s play</Button>
      </Card>
      <section className="elxie-stack" aria-label="Sample activity cards">
        <SectionHeading title="Your activities" />
        <div className="elxie-grid">
          <Card tone="blue" className="elxie-stack"><Gamepad2 aria-hidden="true" /><h3>Free ride</h3><p className="elxie-caption">Drive and explore.</p></Card>
          <Card tone="amber" className="elxie-stack"><Lock aria-hidden="true" /><h3>Challenges</h3><p className="elxie-caption">Learn as you play.</p></Card>
        </div>
      </section>
      <Card className="elxie-stack">
        <SectionHeading title="Buttons" />
        <Button fullWidth variant="secondary" onClick={() => setMessage("Connect sample pressed.")} icon={<Bluetooth />}>Connect</Button>
        <div className="elxie-row">
          <Button variant="outline" onClick={() => setMessage("Replay sample pressed.")}>Replay</Button>
          <Button variant="ghost" onClick={() => setMessage("Skip sample pressed.")}>Skip</Button>
          <IconButton label="Sample settings" icon={<Settings />} onClick={() => setMessage("Settings sample pressed.")} />
        </div>
        <Button variant="danger" fullWidth onClick={() => setMessage("Stop sample pressed.")}>Stop</Button>
        <Button fullWidth disabled>Not available</Button>
        <p className="elxie-caption" role="status">{message}</p>
      </Card>
      <Card className="elxie-stack">
        <SectionHeading title="Status and progress" />
        <div className="elxie-row">
          <StatusPill tone="success" icon={<Check />}>Connected</StatusPill>
          <StatusPill tone="warning">Low battery</StatusPill>
          <StatusPill tone="danger">Disconnected</StatusPill>
          <StatusPill tone="neutral">Waiting</StatusPill>
        </div>
        <ProgressBar label="Mission progress" value={progress} />
        <Button variant="outline" icon={<Plus />} onClick={() => setProgress(p => p >= 100 ? 0 : p + 20)}>Sample progress</Button>
      </Card>
      <Card className="elxie-stack">
        <SectionHeading title="Colours" description="Decorative colours; use semantic text and action tokens for contrast." />
        <div className="elxie-grid">
          {palette.map(([name, token]) => <div key={token}><div style={{ height: "2.75rem", background: "var(" + token + ")", border: "1px solid var(--elxie-line)", borderRadius: "var(--elxie-radius-sm)" }} /><p className="elxie-caption">{name}</p></div>)}
        </div>
      </Card>
    </div>
  </main>;
}
