import Link from "next/link";
import { ArrowLeft, BadgeCheck, Blocks, LockKeyhole, Gamepad2, Gauge, Layers, Route, Star, Waves } from "lucide-react";
import { locationLabel, type Chapter, type Mission } from "@/data/adventures";
import { Card, StatusPill } from "../ui/primitives";
import { ElxieRobot } from "../ui/ElxieRobot";
import { Scene } from "./Scene";
import styles from "./Preview.module.css";

const symbols = { drive: Gamepad2, cards: Layers, sense: Waves, rule: Blocks, track: Route, speed: Gauge };

export function Stamp({ mission, score }: { mission: Mission; score: number | "locked" | undefined }) {
  const Icon = symbols[mission.type];
  const earned = typeof score === "number" && score > 0;
  const status = score === undefined ? "progress unavailable" : score === "locked" ? "locked"
    : `${earned ? "stamp earned" : "unlocked"}, ${score} of 3 stars`;
  return <Link className={styles.stamp} href={`/playground/${mission.id}`}
    data-earned={earned || undefined} data-locked={score === "locked" || undefined}
    aria-label={`Preview ${mission.id} ${mission.name}, ${status}`}>
    <span><Icon size={18} aria-hidden="true" />{mission.id}</span>
    {earned && <BadgeCheck className={styles.seal} size={32} aria-hidden="true" />}
    <strong>{mission.name}</strong>
    <span className={styles.stars} aria-hidden="true">
      {score === "locked" ? <LockKeyhole size={18} /> :
        [1, 2, 3].map(level => <Star key={level} size={18}
          fill={score !== undefined && level <= score ? "#ffda37" : "#fffaf0"} />)}
    </span>
  </Link>;
}

function BackToAdventure() {
  return <Link href="/adventure" className={styles.back}><ArrowLeft size={19} aria-hidden="true" /> Back to Adventure</Link>;
}

export function MissionPreview({ chapter, mission }: { chapter: Chapter; mission: Mission }) {
  return <div className="elxie-stack" data-chapter={chapter.number}>
    <div className="elxie-modal-heading">
      <BackToAdventure />
      <StatusPill tone="warning">Preview</StatusPill>
    </div>
    <div className={styles.hero}>
      <Scene mission={mission} />
      <div><small>Mission {mission.id} · {locationLabel[mission.where]}{mission.challenge && " · Big challenge"}</small>
        <h1 className="elxie-title">{mission.name}</h1></div>
    </div>
    <div className={styles.speech}><ElxieRobot size={84} floating /><p>{mission.say}</p></div>
    <Card><h2 className="elxie-section-title">Your job</h2><p>{mission.job}</p></Card>
    <div><h2 className="elxie-section-title">You need</h2>
      <ul className="elxie-row mt-2">{mission.materials.map(item => <li key={item}><StatusPill>{item}</StatusPill></li>)}</ul>
    </div>
    {mission.steps && <details className={styles.notes}><summary>How it works</summary>
      <ol className="list-decimal pl-5">{mission.steps.map(step => <li key={step}>{step}</li>)}</ol>
    </details>}
    <details className={styles.notes}><summary>Hints</summary>
      <ul className="list-disc pl-5">{mission.hints.map(hint => <li key={hint}>{hint}</li>)}</ul>
    </details>
    <Card>
      <h2 className="elxie-section-title">Star challenges</h2>
      {["Finish the mission", "Try another way", mission.bonus].map((goal, index) =>
        <div className={styles.goal} key={goal}>
          <span aria-label={`${index+1} stars`}>{Array.from({ length: index+1 }, (_, i) => <Star key={i} size={16} aria-hidden="true" />)}</span>
          {goal}
        </div>)}
    </Card>
    <details className={styles.notes}><summary>What you’ll discover</summary><p>{mission.learn}</p></details>
    <p className="elxie-caption">Mission play and star tracking are coming soon.</p>
    <Link href="/adventure" className="elxie-button">Back to the adventure map</Link>
  </div>;
}
