import Link from "next/link";
import { ChevronRight, Lock } from "lucide-react";
import type { GameLevel } from "@/data/gameCatalog";
import type { LevelProgress } from "@/types/colourQuest";
import { StatusPill } from "@/components/ui/primitives";
import { GameStars } from "@/components/ui/GameStars";
type LevelCardProps = { level: GameLevel; mode: string; progress?: LevelProgress; index?: number };
export default function LevelCard({ level, mode, progress }: LevelCardProps) {
  const unlocked = progress?.unlocked ?? (level.id === 1);
  const stars = progress?.stars ?? 0;
  const best = progress?.bestScore ?? 0;
  const content = <>
    <div className="elxie-modal-heading"><span className="elxie-level-number">{level.id}</span>{unlocked ? <ChevronRight size={22} aria-hidden="true" /> : <Lock size={20} aria-label="Locked" />}</div>
    <h3>{level.title}</h3><p className="elxie-caption">{level.description}</p>
    <StatusPill tone={level.difficulty === "Easy" ? "success" : level.difficulty === "Medium" ? "warning" : "danger"}>{level.difficulty}</StatusPill>
    {unlocked ? <><GameStars stars={stars} /><p className="elxie-caption">{best > 0 ? "Best: " + Math.round(best * 100) + "%" : "Not attempted"}</p></> : <p className="elxie-caption">Earn 3 stars on level {level.id - 1} to unlock.</p>}
  </>;
  return unlocked ? <Link className="elxie-level-card" href={`/playground/${mode}/challenges/${level.id}`}>{content}</Link> : <div className="elxie-level-card" data-locked aria-disabled="true">{content}</div>;
}
