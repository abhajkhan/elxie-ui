"use client";
import { useParams } from "next/navigation";
import ModeCard from "@/components/ModeCard";
import { GamePage, GameUnavailable } from "@/components/ui/GamePage";
import { getGameDefinition } from "@/data/gameCatalog";
export default function ModeHubPage() {
  const game = getGameDefinition(useParams<{ mode: string }>().mode);
  if (!game) return <GamePage title="Unknown game" backHref="/playground"><GameUnavailable title="Game not found" description="Choose another game from the Playground." /></GamePage>;
  return <GamePage title={game.title} backHref="/playground">
    <div><h1 className="elxie-title">{game.title}</h1><p className="elxie-caption">{game.description}</p></div>
    {game.comingSoon ? <GameUnavailable title={game.title} description="This game is still in development." upcoming /> : <>
      {game.trainingSteps.length > 0 && <ModeCard title="Training" description="Learn how to play." icon="training" accent={game.accent} href={`/playground/${game.slug}/training`} />}
      {game.levels.length > 0 && <ModeCard title="Challenges" description="Choose a level and test your skills." icon="challenge" accent={game.accent} href={`/playground/${game.slug}/challenges`} />}
    </>}
  </GamePage>;
}
