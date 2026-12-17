"use client";

import { ChapterCard } from "../adventure/ChapterCard";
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
    <ChapterCard chapter={chapter} />
    <GlossyButton href="/playground" icon="map">Browse all chapters</GlossyButton>
  </section>;
}
