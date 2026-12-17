"use client";

import { useContext } from "react";
import Link from "next/link";
import { ChevronRight, Star, Trophy } from "lucide-react";
import { ExplorerContext } from "@/components/FamilySetup";
import { Animal } from "@/components/ProfileCards";
import { Stamp } from "@/components/adventure/Preview";
import { ElxieRobot } from "@/components/ui/ElxieRobot";
import { chapters, missionCount } from "@/data/adventures";
import scenery from "../illustrated-page.module.css";
import styles from "./Journal.module.css";

export default function JournalPage() {
  const child = useContext(ExplorerContext);
  return <main className={`elxie-page ${scenery.journal}`}><div className={`elxie-content ${styles.journal}`}>
    <h1 className="elxie-title">My Explorer Journal</h1>

    <section className={styles.cover} aria-labelledby="journal-owner">
      <div className={styles.owner}>
        {child && <span className={styles.sticker}><Animal card={child.card} /></span>}
        <div className="min-w-0">
          <h2 id="journal-owner">{child ? `${child.name}’s journal` : "Mission collection"}</h2>
          <p>Collect a stamp for every mission.</p>
        </div>
      </div>
      <div className={styles.tallies}>
        <span><Trophy aria-hidden="true" /> 0 of {missionCount} missions</span>
        <span><Star aria-hidden="true" /> 0 stars</span>
      </div>
      <ElxieRobot className={styles.mascot} />
    </section>
    <p className="elxie-caption">Tap a game to preview its three star challenges. Scoring is coming soon.</p>

    {chapters.map(chapter => <section key={chapter.number} className={styles.page} data-page={chapter.number}
      aria-labelledby={`journal-chapter-${chapter.number}`}>
      <Link className={styles.heading} href={`/playground/${chapter.number}`}>
        <span className={styles.number} aria-hidden="true">{chapter.number}</span>
        <h2 id={`journal-chapter-${chapter.number}`}>{chapter.title}</h2>
        <span className={styles.go} aria-hidden="true"><ChevronRight strokeWidth={3.5} /></span>
      </Link>
      <div className={styles.stamps}>
        {chapter.missions.map(mission => <Stamp key={mission.id} mission={mission} />)}
      </div>
      <p className={styles.count}>{chapter.theme} · 0 of {chapter.missions.length} stamps</p>
    </section>)}
  </div></main>;
}
