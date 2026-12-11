"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import LevelCard from "@/components/LevelCard";
import { GamePage, GameUnavailable } from "@/components/ui/GamePage";
import { getGameDefinition } from "@/data/gameCatalog";
import { fetchAndSyncProgress, readLocalProgress } from "@/lib/progressStore";
import type { LevelProgress } from "@/types/colourQuest";

export default function ChallengesPage() {
  const params = useParams<{ mode: string }>();
  const game = getGameDefinition(params.mode);

  // Initialize with empty record for SSR hydration consistency
  const [userProgress, setUserProgress] = useState<Record<number, LevelProgress>>({});

  useEffect(() => {
    if (!game) return;

    // 1. Instantly populate state from local storage cache on client mount
    const localProgress = readLocalProgress(game.slug);
    setUserProgress(localProgress);

    // 2. Sync with server in background
    if (!game.progressSupported) return;
    let mounted = true;
    fetchAndSyncProgress(game.slug)
      .then((data) => {
        if (mounted && data.levels) setUserProgress(data.levels);
      })
      .catch((error) => console.warn("[CHALLENGES] Progress sync error:", error));
    return () => {
      mounted = false;
    };
  }, [game]);

  if (!game) return <GamePage title="Unknown game" backHref="/playground"><GameUnavailable title="Game not found" description="Choose another game from the Playground." /></GamePage>;
  return <GamePage title={game.title + " · Challenges"} backHref={`/playground/${game.slug}`}>
    <div><h1 className="elxie-title">Choose a level</h1><p className="elxie-caption">Earn 3 stars to unlock the next level.</p></div>
    {game.levels.length ? <section className="elxie-level-grid" aria-label="Levels">{game.levels.map(level => <LevelCard key={level.id} level={level} mode={game.slug} progress={userProgress[level.id]} />)}</section> : <GameUnavailable title="Challenges" description="Challenges are still in development." href={`/playground/${game.slug}`} upcoming />}
  </GamePage>;
}
