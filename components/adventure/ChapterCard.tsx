import Link from "next/link";
import { ChevronRight } from "lucide-react";
import type { Chapter } from "@/data/adventures";
import styles from "./ChapterCard.module.css";

export function ChapterCard({ chapter, heading = false }: { chapter: Chapter; heading?: boolean }) {
  const Title = heading ? "h2" : "strong";
  return <Link className={styles.chapter} data-adventure={chapter.number} href={`/playground/${chapter.number}`}>
    <span className={styles.scene} aria-hidden="true" />
    <div className={styles.details}>
      <span className={styles.badge}>Adventure {chapter.number}</span>
      <Title>{chapter.title}</Title>
      <span>{chapter.missions.length} missions · {chapter.theme}</span>
    </div>
    <span className={styles.arrow} aria-hidden="true"><ChevronRight strokeWidth={3.5} /></span>
  </Link>;
}
