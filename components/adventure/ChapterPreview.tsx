import Link from "next/link";
import { ArrowLeft, ChevronRight, LayoutGrid, Trophy } from "lucide-react";
import { locationLabel, type Chapter } from "@/data/adventures";
import { Scene } from "./Scene";
import art from "./ChapterCard.module.css";
import styles from "./ChapterPreview.module.css";

export function ChapterPreview({ chapter }: { chapter: Chapter }) {
  return <main className={`elxie-page ${styles.page}`} data-chapter={chapter.number}>
    <div className={styles.content}>
      <nav className={styles.nav} aria-label="Adventure navigation">
        <Link href="/adventure"><ArrowLeft size={18} aria-hidden="true" />Adventure map</Link>
        <Link href="/playground"><LayoutGrid size={17} aria-hidden="true" />All chapters</Link>
      </nav>
      <header className={`${art.chapter} ${styles.banner}`} data-adventure={chapter.number}>
        <div className={art.details}>
          <span className={art.badge}>Adventure {chapter.number}</span>
          <h1>{chapter.title}</h1>
          <p>{chapter.description}</p>
        </div>
        <span className={art.scene} aria-hidden="true" />
      </header>
      <h2 className={styles.heading}>Mission previews <span>{chapter.missions.length}</span></h2>
      <ol className={styles.list}>
        {chapter.missions.map(mission => <li key={mission.id}>
          <Link className={styles.mission} data-challenge={mission.challenge}
            href={`/playground/${mission.id}`}>
            <div className={styles.picture}><Scene mission={mission} /></div>
            <div className={styles.details}>
              <div className={styles.meta}>
                <span>{mission.id}</span>
                {mission.challenge && <strong><Trophy size={15} aria-hidden="true" /> Big challenge</strong>}
              </div>
              <h3>{mission.name}</h3>
              <p>{locationLabel[mission.where]}</p>
            </div>
            <span className={styles.arrow}><ChevronRight size={20} strokeWidth={3} aria-hidden="true" /></span>
          </Link>
        </li>)}
      </ol>
    </div>
  </main>;
}
