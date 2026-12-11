"use client";
import ModeCard from "@/components/ModeCard";
import { gameCatalog } from "@/data/gameCatalog";
import { useProgressSummaries } from "@/lib/useProgressSummaries";
import { SectionHeading } from "@/components/ui/primitives";
export default function Playground() {
  const { progress } = useProgressSummaries();
  return <main className="elxie-page"><div className="elxie-content elxie-stack">
    <div><h1 className="elxie-title">Playground</h1><p className="elxie-caption">Choose a game and explore with ELXIE.</p></div>
    <SectionHeading title="Games" />
    {gameCatalog.map(game => { const summary = progress[game.id]; return <ModeCard key={game.id} title={game.title} description={game.description} icon={game.icon} accent={game.accent} href={`/playground/${game.slug}`} isComingSoon={game.comingSoon} progress={game.progressSupported ? summary?.progressPercentage ?? 0 : undefined} completedLevels={summary?.completedLevels ?? 0} totalLevels={summary?.totalLevels ?? game.levels.length} />; })}
    <SectionHeading title="Create" />
    {/* Blockly is a separate application; preserve its existing entry and unlocked behavior. */}
    <ModeCard title="Elxie Blocks" description="Snap code blocks together and program your robot." icon="blocks" accent="accent" href="/playground/blocks" />
  </div></main>;
}
