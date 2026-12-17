"use client";

import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { chapters, missionCount, trailStops } from "@/data/adventures";
import { useSimulatedTrail } from "../DeveloperSlots";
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
    <Link className={styles.chapter} data-adventure={chapter.number} href={`/playground/${chapter.number}`}>
      <span className={styles.scene} aria-hidden="true" />
      <span className={styles.details}>
        <span className={styles.badge}>Adventure {chapter.number}</span>
        <strong>{chapter.title}</strong>
        <span>{chapter.missions.length} missions · {chapter.theme}</span>
      </span>
      <span className={styles.arrow} aria-hidden="true"><ChevronRight strokeWidth={3.5} /></span>
    </Link>
    <GlossyButton href="/playground" icon="map">Browse all chapters</GlossyButton>
  </section>;
}
