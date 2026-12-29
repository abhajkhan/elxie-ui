import Link from "next/link";
import { ArrowLeft, Backpack, ChevronDown, Eye, Lightbulb, ListOrdered, Telescope, TriangleAlert, Trophy } from "lucide-react";
import type { Chapter, Mission } from "@/data/adventures";
import { ElxieRobot } from "../ui/ElxieRobot";
import { ButtonLink } from "../ui/primitives";
import type { GuidePage } from "./guidePages";
import styles from "./GuideMission.module.css";

export type GuideMissionProps = { chapter: Chapter; mission: Mission; page: GuidePage };

const STAR_LABELS = ["First star", "Second star", "Bonus star"];

/** A mission preview in the Star Guide's look; missions without a guide page use MissionPreview. */
export function GuideMission({ chapter, mission, page }: GuideMissionProps) {
  const folds = [
    { title: "How it works", Icon: ListOrdered, items: mission.steps ?? [] },
    { title: "Hints", Icon: Lightbulb, items: mission.hints },
    { title: "What you’ll discover", Icon: Telescope, items: [mission.learn] },
  ].filter(fold => fold.items.length > 0);

  return <main className={`elxie-page ${styles.page}`} data-theme={page.theme}>
    <div className={styles.hero}>
      <div className={styles.content}>
        <nav className={styles.topbar} aria-label="Adventure navigation">
          <Link href="/adventure"><ArrowLeft size={18} aria-hidden="true" />Adventure map</Link>
          <Link href={`/adventure/${chapter.number}`}>Adventure {chapter.number} · {chapter.title}</Link>
        </nav>
        <div className={styles.intro}>
          <header className={styles.heading}>
            <span className={styles.badge}><span className="sr-only">Mission </span>{mission.id}</span>
            <div>
              <h1>{mission.name}</h1>
              <p>{page.lead}</p>
            </div>
          </header>
          <div className={styles.speech}><ElxieRobot size={92} floating /><p>{mission.say}</p></div>
        </div>
        <ul className={styles.tags}>
          <li><Eye size={17} aria-hidden="true" />Preview</li>
          <li><Backpack size={17} aria-hidden="true" />You need: {mission.materials.join(" + ").replace(/\+ [A-Z]/g, start => start.toLowerCase())}</li>
          {mission.challenge && <li><Trophy size={17} aria-hidden="true" />Big challenge</li>}
        </ul>
      </div>
    </div>

    <div className={`${styles.content} ${styles.body}`}>
      <ol className={styles.stars}>
        {page.stars.map(({ title, text, Art }, index) => <li key={title} className={styles.card}>
          <div className={styles.picture}><Art /></div>
          <div className={styles.cardText}>
            <p className={styles.starLabel}>
              <svg viewBox="0 0 48 46" aria-hidden="true">
                <path d="M24 3 30.5 16.5 45 18.5 34.5 28.5 37 43 24 36 11 43 13.5 28.5 3 18.5 17.5 16.5Z" />
                <text x="24" y="31">{index + 1}</text>
              </svg>
              {STAR_LABELS[index]}
            </p>
            <h2>{title}</h2>
            <p>{text}</p>
          </div>
        </li>)}
      </ol>

      <section className={styles.plan}>
        <h2>Get all three stars</h2>
        <ol>{page.plan.map((step, index) => <li key={step}><span aria-hidden="true">{index + 1}</span>{step}</li>)}</ol>
      </section>

      {page.watchOut && <p className={styles.watchOut}>
        <TriangleAlert size={24} aria-hidden="true" /><span><strong>Watch out!</strong> {page.watchOut}</span>
      </p>}

      <div className={styles.folds}>
        {folds.map(({ title, Icon, items }) => <details key={title} className={styles.fold}>
          <summary>
            <span className={styles.icon}><Icon size={20} aria-hidden="true" /></span>{title}
            <ChevronDown className={styles.chevron} size={22} strokeWidth={3} aria-hidden="true" />
          </summary>
          <ul>{items.map(item => <li key={item}>{item}</li>)}</ul>
        </details>)}
      </div>

      <p className={styles.soon}>Mission play and star tracking are coming soon.</p>
      <ButtonLink href="/adventure" className={styles.back}>Back to the adventure map</ButtonLink>
    </div>
  </main>;
}
