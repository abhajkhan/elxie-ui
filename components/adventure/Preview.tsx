import Link from "next/link";
import { ArrowLeft, Blocks, ChevronRight, Gamepad2, Gauge, Layers, Route, Star, Waves } from "lucide-react";
import { locationLabel, type Chapter, type Mission } from "@/data/adventures";
import { StatusPill } from "../ui/primitives";
import { ElxieRobot } from "../ui/ElxieRobot";
import { Scene } from "./Scene";
import styles from "./Preview.module.css";

const symbols = { drive: Gamepad2, cards: Layers, sense: Waves, rule: Blocks, track: Route, speed: Gauge };

export function Stamp({ mission }: { mission: Mission }) {
  const Icon = symbols[mission.type];
  return <Link className={styles.stamp} href={`/playground/${mission.id}`} aria-label={`Preview ${mission.id} ${mission.name}, 0 of 3 stars`}>
    <span><Icon size={18} aria-hidden="true" />{mission.id}</span>
    <strong>{mission.name}</strong>
    <span className={styles.stars} aria-hidden="true">
      {[1, 2, 3].map(level => <Star key={level} size={18} fill="#fffaf0" />)}
    </span>
  </Link>;
}

export function ChapterCard({ chapter }: { chapter: Chapter }) {
  return <Link href={`/playground/${chapter.number}`} className={styles.chapter} data-chapter={chapter.number}>
    <Scene mission={chapter.missions[chapter.missions.length - 1]} />
    <div><small>Adventure {chapter.number}</small><h2>{chapter.title}</h2>
      <p className="elxie-caption">{chapter.missions.length} missions · {chapter.theme}</p>
    </div>
    <ChevronRight aria-hidden="true" />
  </Link>;
}

function BackToAdventure() {
  return <Link href="/adventure" className={styles.back}><ArrowLeft size={19} aria-hidden="true" /> Back to Adventure</Link>;
}

export function ChapterPreview({ chapter }: { chapter: Chapter }) {
  return <div className="elxie-stack" data-chapter={chapter.number}>
    <BackToAdventure />
    <div className={styles.hero}>
      <Scene mission={chapter.missions[chapter.missions.length - 1]} />
      <div><small>Adventure {chapter.number}</small><h1 className="elxie-title">{chapter.title}</h1>
        <p>{chapter.description}</p></div>
    </div>
    <h2 className="elxie-section-title">Mission previews</h2>
    {chapter.missions.map(mission => <Link className={styles.chapter} key={mission.id} href={`/playground/${mission.id}`}>
      <Scene mission={mission} />
      <div><small>{mission.id}{mission.challenge && " · Big challenge"}</small>
        <h3>{mission.name}</h3><p className="elxie-caption">{locationLabel[mission.where]}</p></div>
      <ChevronRight aria-hidden="true" />
    </Link>)}
  </div>;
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
    <div className={styles.panel}><h2 className="elxie-section-title">Your job</h2><p>{mission.job}</p></div>
    <div><h2 className="elxie-section-title">You need</h2>
      <ul className={`elxie-row mt-2 ${styles.materials}`}>{mission.materials.map(item => <li key={item}>{item}</li>)}</ul>
    </div>
    {mission.steps && <details className={styles.notes}><summary>How it works</summary>
      <ol className="list-decimal pl-5">{mission.steps.map(step => <li key={step}>{step}</li>)}</ol>
    </details>}
    <details className={styles.notes}><summary>Hints</summary>
      <ul className="list-disc pl-5">{mission.hints.map(hint => <li key={hint}>{hint}</li>)}</ul>
    </details>
    <div className={styles.panel}>
      <h2 className="elxie-section-title">Star challenges</h2>
      {["Finish the mission", "Try another way", mission.bonus].map((goal, index) =>
        <div className={styles.goal} key={goal}>
          <span aria-label={`${index+1} stars`}>{Array.from({ length: index+1 }, (_, i) => <Star key={i} size={18} aria-hidden="true" />)}</span>
          {goal}
        </div>)}
    </div>
    <details className={styles.notes}><summary>What you’ll discover</summary><p>{mission.learn}</p></details>
    <p className="elxie-caption">Mission play and star tracking are coming soon.</p>
    <Link href="/adventure" className="elxie-button">Back to the adventure map</Link>
  </div>;
}
