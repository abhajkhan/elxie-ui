import Link from "next/link";
import type { ReactNode } from "react";
import { Blocks, BookOpen, Map, MapPin, Sparkles, Star } from "lucide-react";
import { ElxieRobot } from "./ElxieRobot";
import styles from "./GlossyButton.module.css";

const icons = {
  blocks: <><Star /><Blocks /><Sparkles /></>,
  map: <><Star /><Map /><MapPin /></>,
  journal: <><Star /><BookOpen /><Sparkles /></>,
};

/** Glossy orange link with a star, a themed icon and a peeking ELXIE, as on Home's Browse all chapters. */
export function GlossyButton({ href, icon, children }: { href: string; icon: keyof typeof icons; children: ReactNode }) {
  return <div className={styles.wrap}>
    <Link className={styles.button} href={href}>
      <span className={styles.icons} aria-hidden="true">{icons[icon]}</span>
      <span>{children}</span>
      <ElxieRobot className={styles.mascot} />
    </Link>
  </div>;
}
