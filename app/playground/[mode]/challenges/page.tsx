"use client";

import { useEffect } from "react";
import { useParams } from "next/navigation";
import LevelCard from "@/components/LevelCard";
import { GamePage, GameUnavailable } from "@/components/ui/GamePage";
import { getGameDefinition } from "@/data/gameCatalog";
import { fetchAndSyncProgress } from "@/lib/progressStore";
import { useLocalProgress } from "@/lib/useLocalProgress";

export default function ChallengesPage() {
  const params = useParams<{ mode: string }>();
  const game = getGameDefinition(params.mode);

  const userProgress = useLocalProgress(game?.slug ?? params.mode);

  useEffect(() => {
    if (!game?.progressSupported) return;
    // Sync writes through the store and notifies progress subscribers.
    void fetchAndSyncProgress(game.slug)
      .catch((error) => console.warn("[CHALLENGES] Progress sync error:", error));
  }, [game]);

  if (!game) return <GamePage title="Unknown game" backHref="/playground"><GameUnavailable title="Game not found" description="Choose another game from the Playground." /></GamePage>;
  return <GamePage title={game.title + " · Challenges"} backHref={`/playground/${game.slug}`}>
    <div><h1 className="elxie-title">Choose a level</h1><p className="elxie-caption">Earn 3 stars to unlock the next level.</p></div>
    {game.levels.length ? <section className="elxie-level-grid" aria-label="Levels">{game.levels.map(level => <LevelCard key={level.id} level={level} mode={game.slug} progress={userProgress[level.id]} />)}</section> : <GameUnavailable title="Challenges" description="Challenges are still in development." href={`/playground/${game.slug}`} upcoming />}
  </GamePage>;
}
