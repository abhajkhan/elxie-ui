"use client";
import { useParams } from "next/navigation";
import { Eye, HelpCircle, Palette, Sparkles, Trophy } from "lucide-react";
import { GamePage, GameUnavailable } from "@/components/ui/GamePage";
import { ButtonLink, Card } from "@/components/ui/primitives";
import { getGameDefinition, type TrainingIcon } from "@/data/gameCatalog";
const icons = { palette: Palette, eye: Eye, sparkles: Sparkles, help: HelpCircle, trophy: Trophy } satisfies Record<TrainingIcon, typeof Palette>;
export default function TrainingPage() {
  const game = getGameDefinition(useParams<{ mode: string }>().mode);
  if (!game) return <GamePage title="Unknown game" backHref="/playground"><GameUnavailable title="Game not found" description="Choose another game from the Playground." /></GamePage>;
  return <GamePage title={game.title + " · Training"} backHref={`/playground/${game.slug}`}>
    <div><h1 className="elxie-title">How to play</h1><p className="elxie-caption">Learn the rules of {game.title}.</p></div>
    {!game.trainingSteps.length ? <GameUnavailable title="Training" description="Training is still in development." href={`/playground/${game.slug}`} upcoming /> : <>
      {game.trainingSteps.map((step, index) => { const Icon = icons[step.icon]; return <Card key={index} className="elxie-training-step"><span className="elxie-game-icon" data-accent="accent"><Icon size={24} aria-hidden="true" /></span><div><h3>{step.title}</h3><p className="elxie-caption">{step.description}</p></div></Card>; })}
      {game.levels.length > 0 && <ButtonLink fullWidth href={`/playground/${game.slug}/challenges`}>Choose a challenge</ButtonLink>}
    </>}
  </GamePage>;
}
