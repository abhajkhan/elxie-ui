"use client";
import { useParams } from "next/navigation";
import { getGameDefinition } from "@/data/gameCatalog";
import { getChallengeRuntime } from "@/games/registry";
import { GamePage, GameUnavailable } from "@/components/ui/GamePage";
export default function ChallengeLevelRoute() {
  const params = useParams<{ mode: string; level: string }>();
  const game = getGameDefinition(params.mode);
  const runtime = getChallengeRuntime(params.mode);
  if (runtime) { const Challenge = runtime.Component; return <Challenge />; }
  const title = game?.title ?? "Unknown game";
  const back = game ? `/playground/${game.slug}/challenges` : "/playground";
  return <div className="elxie-theme"><GamePage title={title} backHref={back}><GameUnavailable title={title} description="This game does not have a challenge runtime yet." href={back} upcoming={Boolean(game)} /></GamePage></div>;
}
