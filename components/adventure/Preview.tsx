import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowLeft, Backpack, BadgeCheck, Blocks, ChevronDown, Eye, LockKeyhole, Gamepad2, Gauge, Layers, Lightbulb,
  ListOrdered, MapPin, Route, Star, Target, Telescope, Trophy, Waves, type LucideIcon } from "lucide-react";
import { locationLabel, type Chapter, type Mission } from "@/data/adventures";
import { isRuleMission } from "@/lib/domain/rules";
import { ElxieRobot } from "../ui/ElxieRobot";
import { ButtonLink } from "../ui/primitives";
import { Scene } from "./Scene";
import styles from "./Preview.module.css";

const symbols = { drive: Gamepad2, cards: Layers, sense: Waves, rule: Blocks, track: Route, speed: Gauge };

export function Stamp({ mission, score, locked }: { mission: Mission; score?: number; locked?: boolean }) {
  const Icon = symbols[mission.type];
  const earned = typeof score === "number" && score > 0;
  const status = locked ? (earned ? `locked, stamp earned, ${score} of 3 stars` : "locked")
    : score === undefined ? "progress unavailable" : `${earned ? "stamp earned" : "unlocked"}, ${score} of 3 stars`;
  return <Link className={styles.stamp} href={`/adventure/${mission.id}`}
    data-earned={earned || undefined} data-locked={locked || undefined}
    aria-label={`Preview ${mission.id} ${mission.name}, ${status}`}>
    <span><Icon size={18} aria-hidden="true" />{mission.id}</span>
    {earned && <BadgeCheck className={styles.seal} size={32} aria-hidden="true" />}
    <strong>{mission.name}</strong>
    <span className={styles.stars} aria-hidden="true">
      {locked && <LockKeyhole size={18} />}
      {(!locked || earned) &&
        [1, 2, 3].map(level => <Star key={level} size={18}
          fill={score !== undefined && level <= score ? "#ffda37" : "#fffaf0"} />)}
    </span>
  </Link>;
}

function Section({ icon: Icon, title, children }: { icon: LucideIcon; title: string; children: ReactNode }) {
  return <section className={styles.section}>
    <h2 className={styles.sectionTitle}><span className={styles.icon}><Icon size={20} aria-hidden="true" /></span>{title}</h2>
    {children}
  </section>;
}

function Fold({ icon: Icon, title, children }: { icon: LucideIcon; title: string; children: ReactNode }) {
  return <details className={styles.section}>
    <summary className={styles.sectionTitle}>
      <span className={styles.icon}><Icon size={20} aria-hidden="true" /></span>{title}
      <ChevronDown className={styles.fold} size={22} strokeWidth={3} aria-hidden="true" />
    </summary>
    {children}
  </details>;
}

export function MissionPreview({ chapter, mission }: { chapter: Chapter; mission: Mission }) {
  const goals = ["Finish the mission", "Try another way", mission.bonus];
  return <main className={`elxie-page elxie-sky-bg ${styles.page}`} data-chapter={chapter.number}>
    <div className={styles.content}>
      <nav className={styles.topbar} aria-label="Adventure navigation">
        <Link href="/adventure"><ArrowLeft size={18} aria-hidden="true" />Adventure map</Link>
        <Link href={`/adventure/${chapter.number}`}>Adventure {chapter.number} · {chapter.title}</Link>
      </nav>
      <div className={styles.layout}>
        <div className={styles.intro}>
          <header className={styles.hero}>
            <div className={styles.picture}><Scene mission={mission} /></div>
            <div className={styles.heroText}>
              <div className={styles.tags}>
                <span className={styles.idTag}>Mission {mission.id}</span>
                <span className={styles.previewTag}><Eye size={15} aria-hidden="true" />Preview</span>
                {mission.challenge && <span className={styles.challengeTag}><Trophy size={15} aria-hidden="true" />Big challenge</span>}
              </div>
              <h1>{mission.name}</h1>
              <p className={styles.where}><MapPin size={17} aria-hidden="true" />{locationLabel[mission.where]}</p>
            </div>
          </header>
          <div className={styles.speech}><ElxieRobot size={84} floating /><p>{mission.say}</p></div>
        </div>
        <div className={styles.sections}>
          <Section icon={Target} title="Your job"><p>{mission.job}</p></Section>
          <Section icon={Backpack} title="You need">
            <ul className={styles.chips}>{mission.materials.map(item => <li key={item}>{item}</li>)}</ul>
          </Section>
          <Section icon={Star} title="Star challenges">
            <ol className={styles.goals}>
              {goals.map((goal, index) => <li key={goal}>
                <span className={styles.goalStars} aria-hidden="true">
                  {Array.from({ length: index + 1 }, (_, i) => <Star key={i} size={17} />)}
                </span>
                <span className="sr-only">{index + 1} {index ? "stars" : "star"}: </span>{goal}
              </li>)}
            </ol>
          </Section>
          {mission.steps && <Fold icon={ListOrdered} title="How it works">
            <ol className={styles.steps}>{mission.steps.map(step => <li key={step}>{step}</li>)}</ol>
          </Fold>}
          <Fold icon={Lightbulb} title="Hints">
            <ul className={styles.hints}>{mission.hints.map(hint => <li key={hint}>{hint}</li>)}</ul>
          </Fold>
          <Fold icon={Telescope} title="What you’ll discover"><p>{mission.learn}</p></Fold>
          {isRuleMission(mission.id) && <ButtonLink href={`/adventure/${mission.id}/rules`}>Build your rule</ButtonLink>}
          <p className={styles.soon}>{isRuleMission(mission.id) ? "Stars come from ELXIE, not the app." : "Mission play and star tracking are coming soon."}</p>
          <ButtonLink href="/adventure">Back to the adventure map</ButtonLink>
        </div>
      </div>
    </div>
  </main>;
}
