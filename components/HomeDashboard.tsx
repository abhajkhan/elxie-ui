"use client";

import { ElxieRobot } from "@/components/ui/ElxieRobot";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useSyncExternalStore } from "react";
import { Bluetooth, Gamepad2, Heart, Maximize2, BookOpen, Map, Blocks } from "lucide-react";
import { useBleConnection } from "@/context/BleContext";
import { DeveloperHomeReady } from "./DeveloperSlots";
import BatteryIndicators from "./ui/BatteryIndicators";
import { Button, ButtonLink, Card, IconButton, ProgressBar, SectionHeading, StatusPill } from "@/components/ui/primitives";
import { Modal } from "@/components/ui/Modal";
import { chapters, missionCount } from "@/data/adventures";
import { ChapterCard } from "./adventure/Preview";
import { getServerTrustLevel, getTrustLevel, subscribeTrustLevel } from "@/lib/progressStore";

function petExpression(connected: boolean, trust: number) {
  if (!connected) return { label: "Resting", tip: "Connect your robot when you are ready to play." };
  if (trust <= 20) return { label: "Quiet", tip: "Try a gentle touch or explore a game together." };
  if (trust <= 40) return { label: "Curious", tip: "Explore a mission or take a free ride." };
  if (trust <= 60) return { label: "Happy", tip: "What would you like to explore next?" };
  if (trust <= 80) return { label: "Excited", tip: "Try a new challenge whenever you like." };
  return { label: "Cheerful", tip: "Explore a mission, build a program or take a break." };
}

export default function HomeDashboard() {
  const { status, openModal } = useBleConnection();
  const router = useRouter();
  const connected = status === "connected";
  const trust = useSyncExternalStore(subscribeTrustLevel, getTrustLevel, getServerTrustLevel);
  const [dialog, setDialog] = useState<"pet" | "trust" | null>(null);
  const mood = petExpression(connected, trust);
  const drive = () => { if (connected) router.push("/rc-mode"); else openModal(); };
  return <section className="elxie-stack" aria-label="Home dashboard">
    {process.env.NODE_ENV === "development" && <DeveloperHomeReady />}
    <Card tone="teal" className="elxie-stack">
      <div className="elxie-modal-heading"><StatusPill tone={connected ? "success" : "neutral"} icon={<Bluetooth />}>{connected ? "Robot connected" : status === "connecting" ? "Connecting…" : "Robot offline"}</StatusPill><IconButton label="Fullscreen robot face" icon={<Maximize2 />} onClick={() => setDialog("pet")} /></div>
      <div className="elxie-pet-hero">
        <div className="elxie-pet-face"><ElxieRobot floating size={144} alt="ELXIE robot" className="elxie-pet-image" /></div>
        <div className="elxie-stack elxie-pet-copy"><h2 className="elxie-section-title">Meet ELXIE</h2><p>{mood.label}</p><p className="elxie-caption">{mood.tip}</p>
        </div>
      </div>
      <div className="elxie-pet-actions">
        <Button variant="outline" icon={<Heart />} onClick={() => setDialog("trust")}>Trust {trust}%</Button>
        <BatteryIndicators compact />
      </div>
    </Card>
    <div className="elxie-stack">
      <SectionHeading title="Your adventure" description={`${chapters.length} chapters · ${missionCount} missions to explore`} />
      <ChapterCard chapter={chapters[0]} />
      <ButtonLink variant="outline" href="/playground">Browse all chapters</ButtonLink>
    </div>
    <div className="elxie-stack">
      <SectionHeading title="Choose your play" />
      <div className="elxie-activity-grid">
        <button type="button" className="elxie-activity" data-tone="blue" onClick={drive}><Gamepad2 size={28} aria-hidden="true" /><strong>Free ride</strong><span>Drive your robot</span></button>
        <Link className="elxie-activity" data-tone="amber" href="/adventure"><Map size={28} aria-hidden="true" /><strong>Adventure</strong><span>Explore the map</span></Link>
        <Link className="elxie-activity" data-tone="coral" href="/programs"><Blocks size={28} aria-hidden="true" /><strong>Programs</strong><span>Build with blocks</span></Link>
        <Link className="elxie-activity" data-tone="teal" href="/journal"><BookOpen size={28} aria-hidden="true" /><strong>Journal</strong><span>See your discoveries</span></Link>
      </div>
    </div>
    {dialog === "trust" && <Modal title="Robot trust" onClose={() => setDialog(null)}><ProgressBar label="Trust level" value={trust} /><p>This is ELXIE’s in-app play indicator. It is not a score of how good a friend you are.</p><p className="elxie-caption">You can interact using the touch sensor or explore challenges. Play at your own pace.</p></Modal>}
    {dialog === "pet" && <Modal title="ELXIE" fullscreen onClose={() => setDialog(null)}><div className="elxie-pet-fullscreen"><div className="elxie-pet-face"><ElxieRobot floating size={192} alt="ELXIE robot" className="elxie-pet-image" /></div><h2 className="elxie-title">{mood.label}</h2><p>{mood.tip}</p></div></Modal>}
  </section>;
}
