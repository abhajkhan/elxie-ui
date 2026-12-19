import Image from "next/image";
import { ChapterCard } from "@/components/adventure/ChapterCard";
import { GlossyButton } from "@/components/ui/GlossyButton";
import { chapters, missionCount } from "@/data/adventures";
import styles from "./browse.module.css";

export default function Playground() {
  return <main className={`elxie-page ${styles.page}`}>
    <div className={styles.content}>
      <header className={styles.welcome}>
        <div>
          <h1>Browse chapters</h1>
          <p>Pick a chapter to preview its missions.</p>
        </div>
        <div className={styles.mascot} aria-hidden="true">
          <Image src="/brand/elxie-happy.svg" width={148} height={111} alt="" unoptimized />
          <Image src="/brand/elxie-wave.svg" width={48} height={48} alt="" unoptimized />
        </div>
      </header>
      <div className={styles.count}>{chapters.length} chapters · {missionCount} missions</div>
      <div className={styles.chapters}>
        {chapters.map(chapter => <ChapterCard key={chapter.number} chapter={chapter} heading />)}
      </div>
      <div className={styles.map}>
        <GlossyButton href="/adventure" icon="map">View adventure map</GlossyButton>
      </div>
    </div>
  </main>;
}
