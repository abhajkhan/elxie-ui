"use client";

import Link from "next/link";
import { ChevronRight, Star } from "lucide-react";
import { chapters, missionCount, trailStops } from "@/data/adventures";
import { useSimulatedTrail } from "@/features/controls/DeveloperSlots";
import { GlossyButton } from "../ui/GlossyButton";
import styles from "./HomeAdventure.module.css";

export default function HomeAdventure() {
  const trail = useSimulatedTrail();
  const chapter = trailStops[(trail?.length ?? 0) - 1]?.chapter ?? chapters[0];

  return <section className={styles.adventure} aria-labelledby="home-adventure">
    <header>
      <h2 id="home-adventure">Your adventure</h2>
      <p>{chapters.length} chapters · {missionCount} missions to explore</p>
    </header>
    <Link href={`/adventure/${chapter.number}`} className={styles.banner} data-chapter={chapter.number}>
      <div className={styles.panel}>
        <span className={styles.stars} aria-hidden="true"><Star /><Star /><Star /></span>
        <div className={styles.details}>
          <span className={styles.badge}>Adventure {chapter.number}</span>
          <strong>{chapter.title}</strong>
          <span>{chapter.missions.length} missions · {chapter.theme}</span>
        </div>
        <span className={styles.arrow} aria-hidden="true"><ChevronRight strokeWidth={3.5} /></span>
      </div>
    </Link>
    <GlossyButton href="/playground" icon="map">Browse all chapters</GlossyButton>
  </section>;
}
