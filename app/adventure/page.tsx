import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Flag, Sparkles, Star } from "lucide-react";
import { chapters, locationLabel, missionCount } from "@/data/adventures";
import { StatusPill } from "@/components/ui/primitives";
import { GlossyButton } from "@/components/ui/GlossyButton";
import styles from "./trail.module.css";

const friends = ["elxie-happy", "owl", "elxie-curious", "turtle", "elxie-excited", "elxie-thinking"];

function TrailFriends({ index }: { index: number }) {
  const friend = friends[index % friends.length];
  const robot = friend.startsWith("elxie");
  return <div className={styles.scenery} aria-hidden="true">
    <div className={styles.friend}>
      <Image src={`/brand/${friend}.svg`} alt="" width={robot ? 76 : 50} height={robot ? 57 : 50} unoptimized />
      <Sparkles size={18} />
    </div>
    <svg viewBox="0 0 80 60" className={styles.garden}>
      <ellipse cx="40" cy="51" rx="35" ry="6" fill="#166347" opacity=".14" />
      {index % 2 ? <>
        <path d="M29 50V33M53 50V34" stroke="#9e583b" strokeWidth="6" strokeLinecap="round" />
        <path d="M29 5 10 40H48Z" fill="#149787" stroke="#149787" strokeWidth="6" strokeLinejoin="round" />
        <path d="M53 16 39 42H67Z" fill="#84cf48" stroke="#84cf48" strokeWidth="6" strokeLinejoin="round" />
      </> : <>
        <path d="M36 51Q18 51 15 35Q30 35 36 51M36 51Q43 34 59 37Q53 53 36 51" fill="#239c70" />
        <path d="M36 51V24" stroke="#239c70" strokeWidth="4" />
        {[0,72,144,216,288].map(angle => <circle key={angle} cx="36" cy="13" r="8" transform={`rotate(${angle} 36 23)`} fill="#ff6486" />)}
        <circle cx="36" cy="23" r="7" fill="#ffde53" />
      </>}
      <path d="M66 5l2 6 6 2-6 2-2 6-2-6-6-2 6-2Z" fill="white" />
    </svg>
  </div>;
}

/**
 * One stretch of the continuous map road, in units of 100 per stop. It enters from the
 * centre above the trail (behind the chapter banner, from the previous milestone) and
 * leaves through the centre below it toward the next milestone, so the stretches join up.
 */
const ROAD_REACH = 80;
function Road({ count }: { count: number }) {
  const zigzag = Array.from({ length: count - 1 }, (_, i) => {
    const x = i % 2 ? 80 : 20;
    return `C ${x} ${i*100+100} ${100-x} ${i*100+100} ${100-x} ${i*100+150}`;
  }).join(" ");
  const end = count * 100 - 50;
  const endX = count % 2 ? 20 : 80;
  // Starts and ends under the milestone stops above and below the region, which cover the ends.
  const d = `M50 ${-ROAD_REACH} C50 -20 20 -10 20 50 ${zigzag} C${endX} ${end+50} 50 ${end+40} 50 ${count*100 + ROAD_REACH - 50}`;
  return <svg className={styles.road} viewBox={`0 0 100 ${count*100}`} preserveAspectRatio="none" aria-hidden="true">
    <path d={d} fill="none" stroke="var(--route)" strokeOpacity=".25" strokeWidth="32" vectorEffect="non-scaling-stroke" />
    <path d={d} fill="none" stroke="#fffdf2" strokeWidth="25" vectorEffect="non-scaling-stroke" />
    <path d={d} fill="none" stroke="var(--route)" strokeWidth="4" strokeDasharray="6 12" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
  </svg>;
}

export default function AdventurePage() {
  return <main className="elxie-page"><div className="elxie-content elxie-stack">
    <div className="elxie-modal-heading">
      <h1 className="elxie-title">Adventure</h1>
      <StatusPill tone="warning" icon={<Star />}>0 stars</StatusPill>
    </div>
    <p>Tap a stop to preview any of the {missionCount} missions. Play and scoring are coming soon.</p>
    <GlossyButton href="/playground" icon="map">Browse chapters</GlossyButton>
    <div className={styles.gate} data-chapter="1"><Sparkles aria-hidden="true" /> Wake up · Pat ELXIE’s head</div>
    {chapters.map(chapter => <section key={chapter.number} data-chapter={chapter.number}>
      <div className={styles.region}>
        <Link href={`/playground/${chapter.number}`} className={styles.header}>
          <div><h2>{chapter.number}. {chapter.title}</h2>
            <small>{chapter.theme} · {chapter.missions.length} missions</small>
          </div>
          <ArrowRight size={20} aria-hidden="true" />
        </Link>
        <div className={styles.trail}>
          <Road count={chapter.missions.length} />
          <ol>
            {chapter.missions.map((mission, index) => <li key={mission.id}>
              <Link href={`/playground/${mission.id}`} className={styles.stop}>
                <span className={styles.number}>{mission.id}</span>
                <div className={styles.label}>
                  <strong>{mission.name}</strong>
                  <small>{mission.challenge ? "Big challenge" : locationLabel[mission.where]}</small>
                </div>
              </Link>
              {index < chapter.missions.length - 1 && <TrailFriends index={index + chapter.number - 1} />}
            </li>)}
          </ol>
        </div>
      </div>
      <div className={styles.gate}><Flag size={20} aria-hidden="true" />{chapter.milestone}</div>
    </section>)}
    <GlossyButton href="/journal" icon="journal">My Explorer Journal</GlossyButton>
  </div></main>;
}
