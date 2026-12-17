import Link from "next/link";
import { ChevronRight, Map, MapPin, Star } from "lucide-react";
import { chapters, missionCount } from "@/data/adventures";
import { ElxieRobot } from "../ui/ElxieRobot";
import styles from "./HomeAdventure.module.css";

export default function HomeAdventure() {
  const chapter = chapters[0];

  return <section className={styles.adventure} aria-labelledby="home-adventure">
    <header>
      <h2 id="home-adventure">Your adventure</h2>
      <p>{chapters.length} chapters · {missionCount} missions to explore</p>
    </header>
    <Link className={styles.chapter} href={`/playground/${chapter.number}`}>
      <span className={styles.details}>
        <span className={styles.badge}>Adventure {chapter.number}</span>
        <strong>{chapter.title}</strong>
        <span>{chapter.missions.length} missions · {chapter.theme}</span>
        <span className={styles.arrow} aria-hidden="true"><ChevronRight strokeWidth={4} /></span>
      </span>
      <span className={styles.stars} aria-hidden="true"><Star /><Star /><Star /></span>
    </Link>
    <Link className={styles.browse} href="/playground">
      <span className={styles.map} aria-hidden="true">
        <Star /><Map /><MapPin />
      </span>
      <span>Browse all chapters</span>
      <ElxieRobot className={styles.mascot} />
    </Link>
  </section>;
}
