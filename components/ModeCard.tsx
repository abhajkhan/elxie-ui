import Link from "next/link";
import { Blocks, ChevronRight, Gamepad2, Lock, Gauge, Trophy, Palette, BrainCircuit, TrafficCone } from "lucide-react";
import { ProgressBar, StatusPill } from "@/components/ui/primitives";

type ModeCardProps = {
  title: string; description: string;
  icon: "game" | "memory" | "reflex" | "drive" | "challenge" | "training" | "blocks";
  accent: "primary" | "accent" | "warning";
  href: string; progress?: number; completedLevels?: number; totalLevels?: number;
  isComingSoon?: boolean; locked?: boolean; lockedHint?: string; index?: number;
};
const icons = { game: Palette, memory: BrainCircuit, reflex: TrafficCone, drive: Gamepad2, challenge: Trophy, training: Gauge, blocks: Blocks };
export default function ModeCard({ title, description, icon, accent, href, progress, completedLevels, totalLevels, isComingSoon, locked, lockedHint }: ModeCardProps) {
  const Icon = icons[icon];
  const content = <>
    <span className="elxie-game-icon" data-accent={accent}><Icon size={27} aria-hidden="true" /></span>
    <div className="elxie-mode-body">
      <h3>{title}</h3><p className="elxie-caption">{description}</p>
      {isComingSoon && <StatusPill tone="info">Coming soon</StatusPill>}
      {locked && <p className="elxie-caption">{lockedHint ?? "Locked"}</p>}
      {typeof progress === "number" && <><ProgressBar label="Progress" value={progress} /><p className="elxie-caption">{completedLevels ?? 0}/{totalLevels ?? 0} levels completed</p></>}
    </div>
    {locked ? <Lock size={20} aria-label="Locked" /> : <ChevronRight size={20} aria-hidden="true" />}
  </>;
  return locked ? <div className="elxie-mode-card" aria-disabled="true">{content}</div> : <Link className="elxie-mode-card" href={href}>{content}</Link>;
}
