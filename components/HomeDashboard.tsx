"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { memo, useEffect, useState, useSyncExternalStore } from "react";
import { Bluetooth, ChevronLeft, ChevronRight, Gamepad2, Heart, Maximize2, Palette, Star, Trophy, Blocks } from "lucide-react";
import { useBleConnection } from "@/context/BleContext";
import ColorWheelModal from "@/components/ColorWheelModal";
import { Button, ButtonLink, Card, IconButton, ProgressBar, SectionHeading, StatusPill } from "@/components/ui/primitives";
import { Modal } from "@/components/ui/Modal";
import { gameCatalog } from "@/data/gameCatalog";
import { fetchAndSyncProgress, getServerTrustLevel, getTrustLevel, subscribeTrustLevel, readLocalProgress } from "@/lib/progressStore";
import { calculateGameProgress } from "@/lib/colourQuest";

function petExpression(connected: boolean, trust: number) {
  if (!connected) return { image: "/sleep.png", label: "Resting", tip: "Connect your robot when you are ready to play." };
  if (trust <= 20) return { image: "/sad.png", label: "Quiet", tip: "Try a gentle touch or explore a game together." };
  if (trust <= 40) return { image: "/warning.png", label: "Curious", tip: "Try one of ELXIE’s games or take a free ride." };
  if (trust <= 60) return { image: "/happy.png", label: "Happy", tip: "What would you like to explore next?" };
  if (trust <= 80) return { image: "/star.png", label: "Excited", tip: "Try a new challenge whenever you like." };
  return { image: "/heart.png", label: "Cheerful", tip: "Choose a game, build a program or take a break." };
}

const games = gameCatalog.filter(game => game.progressSupported);
type Progress = { done: number; total: number; stars: number; percent: number };
type ProgressMap = Record<string, Progress>;
function summarize(levels: ReturnType<typeof readLocalProgress>, total: number): Progress {
  const summary = calculateGameProgress(levels, total);
  return { done: summary.completedLevels, total: summary.totalLevels, percent: summary.progressPercentage, stars: Object.values(levels).reduce((sum, level) => sum + level.stars, 0) };
}

const ChallengeProgress = memo(function ChallengeProgress() {
  const [progress, setProgress] = useState<ProgressMap>({});
  const [index, setIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let alive = true;
    // Same cached progress and merge logic as other game screens.
    setProgress(Object.fromEntries(games.map(game => [game.id, summarize(readLocalProgress(game.slug), game.levels.length)])));
    void Promise.allSettled(games.map(async game => {
      const result = await fetchAndSyncProgress(game.slug);
      return [game.id, summarize(result.levels ?? readLocalProgress(game.slug), game.levels.length)] as const;
    })).then(results => {
      if (!alive) return;
      const entries = results.flatMap(result => result.status === "fulfilled" ? [result.value] : []);
      setProgress(previous => ({ ...previous, ...Object.fromEntries(entries) }));
      setLoading(false);
    });
    return () => { alive = false; };
  }, []);
  const game = games[index];
  if (!game) return null;
  const item = progress[game.id];
  const totalStars = Object.values(progress).reduce((sum, p) => sum + p.stars, 0);
  const playedGames = Object.values(progress).filter(p => p.done > 0).length;
  return <Card className="elxie-stack">
    <div className="elxie-modal-heading">
      <SectionHeading title="Your progress" description="Your best results so far." />
      <Trophy size={24} aria-hidden="true" />
    </div>
    <div className="elxie-progress-summary">
      <div><Star size={20} aria-hidden="true" /><strong>{Object.keys(progress).length ? totalStars : "—"}</strong><span>Stars</span></div>
      <div><Gamepad2 size={20} aria-hidden="true" /><strong>{Object.keys(progress).length ? playedGames + "/" + games.length : "—"}</strong><span>Games played</span></div>
    </div>
    <div className="elxie-game-preview">
      <div className="elxie-progress-nav">
        <IconButton label="Previous game" icon={<ChevronLeft />} onClick={() => setIndex(i => (i + games.length - 1) % games.length)} />
        <div aria-live="polite"><h3>{game.title}</h3><p className="elxie-caption">{index + 1} of {games.length}</p></div>
        <IconButton label="Next game" icon={<ChevronRight />} onClick={() => setIndex(i => (i + 1) % games.length)} />
      </div>
      {item ? <><ProgressBar label="Levels completed" value={item.percent} /><p className="elxie-caption">{item.done}/{item.total} levels · {item.stars} stars</p></> : <p className="elxie-caption">Loading progress…</p>}
      <ButtonLink fullWidth variant="outline" href={`/playground/${game.slug}`}>Open game</ButtonLink>
    </div>
    {loading && <p className="elxie-caption" role="status">Checking saved progress…</p>}
    <ButtonLink fullWidth href="/playground">All games</ButtonLink>
  </Card>;
});

export default function HomeDashboard() {
  const { status, openModal, setLedColor } = useBleConnection();
  const router = useRouter();
  const connected = status === "connected";
  const trust = useSyncExternalStore(subscribeTrustLevel, getTrustLevel, getServerTrustLevel);
  const [dialog, setDialog] = useState<"pet" | "trust" | "lights" | null>(null);
  const mood = petExpression(connected, trust);
  const drive = () => { if (connected) router.push("/rc-mode"); else openModal(); };
  const sendRgb = (r: number, g: number, b: number) => {
    if (!connected) { setDialog(null); openModal(); return; }
    void setLedColor(r, g, b).catch(error => console.warn("[HOME] LED command failed", error));
  };
  const lights = () => { if (connected) setDialog("lights"); else openModal(); };
  return <section className="elxie-stack" aria-label="Home dashboard">
    <div><h1 className="elxie-title">Hello, explorer!</h1><p className="elxie-caption">What will you do with ELXIE today?</p></div>
    <Card tone="teal" className="elxie-stack">
      <div className="elxie-modal-heading"><StatusPill tone={connected ? "success" : "neutral"} icon={<Bluetooth />}>{connected ? "Robot connected" : status === "connecting" ? "Connecting…" : "Robot offline"}</StatusPill><IconButton label="Fullscreen robot face" icon={<Maximize2 />} onClick={() => setDialog("pet")} /></div>
      <div className="elxie-pet-hero">
        <div className="elxie-pet-face"><Image src={mood.image} alt={`ELXIE expression: ${mood.label}`} width={256} height={256} sizes="(max-width: 359px) 112px, 144px" className="elxie-pet-image" priority /></div>
        <div className="elxie-stack elxie-pet-copy"><h2 className="elxie-section-title">Meet ELXIE</h2><p>{mood.label}</p><p className="elxie-caption">{mood.tip}</p></div>
      </div>
      <div className="elxie-pet-actions">
        <Button variant="outline" icon={<Heart />} onClick={() => setDialog("trust")}>Trust {trust}%</Button>
        <Button variant="outline" icon={<Palette />} onClick={lights}>Lights</Button>
      </div>
      <Button fullWidth icon={connected ? <Gamepad2 /> : <Bluetooth />} onClick={drive}>{connected ? "Drive ELXIE" : "Connect ELXIE"}</Button>
    </Card>
    <div className="elxie-stack">
      <SectionHeading title="Choose your play" />
      <div className="elxie-activity-grid">
        <button type="button" className="elxie-activity" data-tone="blue" onClick={drive}><Gamepad2 size={28} aria-hidden="true" /><strong>Free ride</strong><span>Drive your robot</span></button>
        <Link className="elxie-activity" data-tone="amber" href="/playground"><Trophy size={28} aria-hidden="true" /><strong>Challenges</strong><span>Play and learn</span></Link>
        <Link className="elxie-activity" data-tone="coral" href="/playground/blocks"><Blocks size={28} aria-hidden="true" /><strong>Programs</strong><span>Build with blocks</span></Link>
        <button type="button" className="elxie-activity" data-tone="teal" onClick={lights}><Palette size={28} aria-hidden="true" /><strong>Robot lights</strong><span>Choose a colour</span></button>
      </div>
    </div>
    <ChallengeProgress />
    {dialog === "lights" && <ColorWheelModal onClose={() => setDialog(null)} sendRgb={sendRgb} />}
    {dialog === "trust" && <Modal title="Robot trust" onClose={() => setDialog(null)}><ProgressBar label="Trust level" value={trust} /><p>This is ELXIE’s in-app play indicator. It is not a score of how good a friend you are.</p><p className="elxie-caption">You can interact using the touch sensor or explore challenges. Play at your own pace.</p></Modal>}
    {dialog === "pet" && <Modal title="ELXIE" fullscreen onClose={() => setDialog(null)}><div className="elxie-pet-fullscreen"><div className="elxie-pet-face"><Image src={mood.image} alt={`ELXIE expression: ${mood.label}`} width={384} height={384} sizes="(max-width: 480px) 80vw, 384px" className="elxie-pet-image" /></div><h2 className="elxie-title">{mood.label}</h2><p>{mood.tip}</p></div></Modal>}
  </section>;
}
