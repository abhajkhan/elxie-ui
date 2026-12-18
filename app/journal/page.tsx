"use client";

import { useContext } from "react";
import Image from "next/image";
import Link from "next/link";
import { ChevronRight, Sparkles, Star, Trophy } from "lucide-react";
import { useSimulatedTrail } from "@/components/DeveloperSlots";
import { ExplorerContext } from "@/components/FamilySetup";
import { cards } from "@/lib/family";
import { Stamp } from "@/components/adventure/Preview";
import { ElxieRobot } from "@/components/ui/ElxieRobot";
import { chapters, journalProgress, missionCount } from "@/data/adventures";
import scenery from "../illustrated-page.module.css";
import styles from "./Journal.module.css";

function MiniAvatar({ name }: { name: "Owl" | "Turtle" }) {
  return <Image src={`/brand/profiles/${name.toLowerCase()}.svg`} alt="" width={72} height={72} unoptimized />;
}

export default function JournalPage() {
  const child = useContext(ExplorerContext);
  const progress = journalProgress(useSimulatedTrail());
  return <main className={`elxie-page ${scenery.journal}`}><div className={`elxie-content ${styles.journal}`}>
    <h1 className="elxie-title">My Explorer Journal</h1>

    <section className={styles.cover} aria-labelledby="journal-owner">
      <div className={styles.owner}>
        {child && <span className={styles.sticker}><MiniAvatar name={cards[child.card]} /></span>}
        <div className="min-w-0">
          <h2 id="journal-owner">{child ? `${child.name}’s journal` : "Mission collection"}</h2>
          <p>Earn a stamp with your first star in each mission.</p>
        </div>
        <ElxieRobot className={styles.mascot} floating />
      </div>
      <div className={styles.tallies} aria-live="polite">
        <span><Trophy aria-hidden="true" /> {progress ? `${progress.stamps} of ${missionCount} missions` : `${missionCount} missions`}</span>
        <span><Star aria-hidden="true" /> {progress ? `${progress.stars} ${progress.stars === 1 ? "star" : "stars"}` : "Stars unavailable"}</span>
      </div>
    </section>
    <p className={styles.hint}>
      <strong>{progress ? "Simulation · Test progress clears on refresh." : "Adventure progress unavailable."}</strong>
      <br />Tap a stamp to preview its challenges.
    </p>

    {chapters.map(chapter => <section key={chapter.number} className={styles.page} data-page={chapter.number}
      aria-labelledby={`journal-chapter-${chapter.number}`}>
      <Link className={styles.heading} href={`/playground/${chapter.number}`}>
        <span className={styles.number} aria-hidden="true">{chapter.number}</span>
        <div>
          <h2 id={`journal-chapter-${chapter.number}`}>{chapter.title}</h2>
          <p>{chapter.theme}</p>
        </div>
        <span className={styles.go} aria-hidden="true"><ChevronRight strokeWidth={3.5} /></span>
      </Link>
      <div className={styles.stamps}>
        {chapter.missions.map(mission => <Stamp key={mission.id} mission={mission}
          score={progress ? progress.scores.get(mission.id) ?? "locked" : undefined} />)}
        {chapter.missions.length % 2 === 1 && <span className={styles.bonusArt} aria-hidden="true">
          <Sparkles />
          <Image src={chapter.number === 3 ? "/brand/elxie-curious.svg" : "/brand/elxie-excited.svg"}
            alt="" width={90} height={90} unoptimized />
        </span>}
      </div>
      <div className={styles.friends}>
        <MiniAvatar name={chapter.number % 2 ? "Owl" : "Turtle"} />
        <p className={styles.count}>{progress ? `${progress.stampsByChapter.get(chapter.number) ?? 0} of ${chapter.missions.length} stamps` : `${chapter.missions.length} missions`}</p>
        <MiniAvatar name={chapter.number % 2 ? "Turtle" : "Owl"} />
      </div>
    </section>)}
  </div></main>;
}
