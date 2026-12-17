"use client";

import { useEffect, useRef } from "react";
import { useSimulatedTrail } from "@/components/DeveloperSlots";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, LockKeyhole, LockOpen, Sparkles, Star } from "lucide-react";
import { chapters, locationLabel, missionCount, trailStops } from "@/data/adventures";
import { StatusPill } from "@/components/ui/primitives";
import { GlossyButton } from "@/components/ui/GlossyButton";
import styles from "./trail.module.css";

const friends = ["owl", "turtle"];

function TrailFriends({ index }: { index: number }) {
  const friend = friends[index % friends.length];
  return <div className={styles.scenery} aria-hidden="true">
    <div className={styles.friend}>
      <Image src={`/brand/${friend}.svg`} alt="" width={50} height={50} unoptimized />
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

function RoadPaint({ d, progress }: { d: string; progress?: string }) {
  return <>
    <path d={d} fill="none" stroke="var(--route)" strokeOpacity=".25" strokeWidth="32" vectorEffect="non-scaling-stroke" />
    <path d={d} fill="none" stroke="#fffdf2" strokeWidth="25" vectorEffect="non-scaling-stroke" />
    <path d={d} fill="none" stroke="#a3b4be" strokeWidth="4" strokeDasharray="6 12" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
    {progress && <>
      <path d={progress} fill="none" stroke="var(--route)" strokeWidth="21" vectorEffect="non-scaling-stroke" />
      <path d={progress} fill="none" stroke="white" strokeWidth="4" strokeDasharray="6 12" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
    </>}
  </>;
}

function Connector({ className, active }: { className: string; active: boolean }) {
  const line = "M50 0 V100";
  return <svg className={className} viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
    <RoadPaint d={line} progress={active ? line : undefined} />
  </svg>;
}

// Each grid row spans 100 units. Keep the approach vertical through the stars
// and meet the chapter connectors at the exact centre of each trail edge.
function Road({ count, open }: { count: number; open: number }) {
  const segments = ["M50 0 C50 16 20 12 20 26 V50"];
  for (let i = 1; i < count; i++) {
    const x = i % 2 ? 80 : 20;
    const y = i * 100;
    segments.push(`C${100-x} ${y+8} ${x} ${y-16} ${x} ${y+22} V${y+50}`);
  }
  const bottom = count * 100;
  segments.push(`C${count % 2 ? 20 : 80} ${bottom-16} 50 ${bottom-24} 50 ${bottom}`);
  return <svg className={styles.road} viewBox={`0 0 100 ${bottom}`} preserveAspectRatio="none" aria-hidden="true">
    <RoadPaint d={segments.join(" ")} progress={segments.slice(0, Math.max(0, open)).join(" ")} />
  </svg>;
}

function Gate({ position, open }: { position: number; open: number }) {
  const locked = position >= open;
  const latest = position === open - 1;
  const Lock = locked ? LockKeyhole : LockOpen;
  return <div className={styles.gate} data-chapter={position === 0 ? "1" : undefined}
    data-locked={locked || undefined} aria-current={latest ? "step" : undefined}>
    {latest && <Image src="/brand/elxie-happy.svg" alt="ELXIE" width={54} height={41} unoptimized />}
    <span>{trailStops[position].name}{position === 0 && " · Pat ELXIE’s head"}</span>
    <Lock size={20} aria-hidden="true" />
    <span className="sr-only">{locked ? "Locked" : latest ? "You’re here" : "Unlocked"}</span>
  </div>;
}

export default function AdventurePage() {
  const trail = useSimulatedTrail();
  const open = trail?.length ?? 2;
  const map = useRef<HTMLElement>(null);
  const previous = useRef(open);
  useEffect(() => {
    if (previous.current !== open) map.current?.querySelector('[aria-current="step"]')?.scrollIntoView({ block: "center" });
    previous.current = open;
  }, [open]);
  const latestStop = trailStops[open - 1];
  const total = trail?.reduce((sum, value) => sum + value, 0);
  return <main ref={map} className="elxie-page"><div className="elxie-content elxie-stack">
    <div className="elxie-modal-heading">
      <h1 className="elxie-title">Adventure</h1>
      <StatusPill tone="warning" icon={<Star />}>{total === undefined ? "Stars unavailable" : `${total} test stars`}</StatusPill>
    </div>
    <p>{trail ? "Simulation · " : ""}{latestStop ? `Follow ELXIE to ${latestStop.id ? "mission " + latestStop.id : latestStop.name}.` : "Unlock Wake up to begin."} Browse chapters to preview all {missionCount} missions.</p>
    <GlossyButton href="/playground" icon="map">Browse chapters</GlossyButton>
    <Gate position={0} open={open} />
    {chapters.map(chapter => {
      const offset = trailStops.findIndex(stop => stop.id === chapter.missions[0].id);
      return <section key={chapter.number} className={styles.chapter} data-chapter={chapter.number}>
        <div className={styles.region}>
          <Connector className={styles.entry} active={open > offset} />
          <Link href={`/playground/${chapter.number}`} className={styles.header}>
            <div><h2>{chapter.number}. {chapter.title}</h2>
              <small>{chapter.theme} · {chapter.missions.length} missions</small>
            </div>
            <ArrowRight size={20} aria-hidden="true" />
          </Link>
          <div className={styles.trail}>
            <Road count={chapter.missions.length} open={open - offset} />
            <ol>
              {chapter.missions.map((mission, index) => {
                const position = offset + index;
                const locked = position >= open;
                const latest = position === open - 1;
                const stars = trail?.[position] ?? 0;
                const Lock = locked ? LockKeyhole : LockOpen;
                const contents = <>
                  <span className={styles.number}>
                    <span className={styles.stars} aria-hidden="true">
                      {[1, 2, 3].map(n => <Star key={n} size={22} fill={n <= stars ? "#ffda37" : "white"}
                        color={n <= stars ? "#ac6200" : "#687f91"} />)}
                    </span>
                    {latest ? <Image src="/brand/elxie-happy.svg" alt="" width={70} height={53} unoptimized /> : mission.id}
                    <span className={styles.lock}><Lock size={15} strokeWidth={3} aria-hidden="true" /></span>
                  </span>
                  <div className={styles.label}>
                    <strong>{latest && `${mission.id} · `}{mission.name}</strong>
                    <small>{locked ? "Locked" : latest ? "You’re here" : mission.challenge ? "Big challenge" : locationLabel[mission.where]}</small>
                  </div>
                </>;
                return <li key={mission.id}>
                  {locked ? <div className={styles.stop} data-locked>{contents}</div> :
                    <Link href={`/playground/${mission.id}`} className={styles.stop}
                      aria-current={latest ? "step" : undefined}
                      aria-label={`${mission.id} ${mission.name}, ${latest ? "current mission" : "unlocked"}, ${trail ? stars + " of 3 test stars" : "stars unavailable"}`}>
                      {contents}
                    </Link>}
                  {index < chapter.missions.length - 1 && <TrailFriends index={index + chapter.number - 1} />}
                </li>;
              })}
            </ol>
          </div>
          <Connector className={styles.exit} active={open > offset + chapter.missions.length} />
        </div>
        <Gate position={offset + chapter.missions.length} open={open} />
      </section>;
    })}
    <GlossyButton href="/journal" icon="journal">My Explorer Journal</GlossyButton>
  </div></main>;
}
