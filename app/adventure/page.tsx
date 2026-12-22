"use client";

import { type CSSProperties, useEffect, useRef } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, LockKeyhole, LockOpen, Sparkles, Star } from "lucide-react";
import { chapters, locationLabel, missionCount, trailStops } from "@/data/adventures";
import { StatusPill } from "@/components/ui/primitives";
import { GlossyButton } from "@/components/ui/GlossyButton";
import { useAdventureProgress } from "@/components/adventure/useAdventureProgress";
import styles from "./trail.module.css";

function TrailFriend({ owl, right }: { owl: boolean; right: boolean }) {
  return <span className={styles.friend} data-right={right || undefined} aria-hidden="true">
    <Image src={owl ? "/brand/profiles/owl.svg" : "/brand/profiles/turtle.svg"}
      alt="" width={56} height={56} unoptimized />
    <Sparkles size={16} />
  </span>;
}

function RoadPaint({ d, progress }: { d: string; progress?: string }) {
  return <>
    <path d={d} fill="none" stroke="var(--route)" strokeOpacity=".25" strokeWidth="24" vectorEffect="non-scaling-stroke" />
    <path d={d} fill="none" stroke="#fffdf2" strokeWidth="20" vectorEffect="non-scaling-stroke" />
    <path d={d} fill="none" stroke="#a3b4be" strokeWidth="4" strokeDasharray="6 12" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
    {progress && <path d={progress} fill="none" stroke="var(--route)" strokeWidth="9" vectorEffect="non-scaling-stroke" />}
  </>;
}

function Connector({ className, active }: { className: string; active: boolean }) {
  const line = "M50 0 V100";
  return <svg className={className} viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
    <RoadPaint d={line} progress={active ? line : undefined} />
  </svg>;
}

// The SVG and the HTML stops share horizontal percentages. Each row is 100 SVG units.
function Road({ points, open }: { points: number[]; open: number }) {
  const segments = points.map((x, i) => {
    const y = i * 100;
    if (i === 0) return `M50 0 C50 24 ${x} 12 ${x} 50`;
    const start = points[i - 1];
    return `C${start} ${y + 6} ${x} ${y - 6} ${x} ${y + 50}`;
  });
  const bottom = points.length * 100;
  segments.push(`C${points.at(-1)} ${bottom-12} 50 ${bottom-24} 50 ${bottom}`);
  return <svg className={styles.road} viewBox={`0 0 100 ${bottom}`} preserveAspectRatio="none" aria-hidden="true">
    <RoadPaint d={segments.join(" ")} progress={segments.slice(0, Math.max(0, open)).join(" ")} />
  </svg>;
}

// Desktop chapters form one continuous trail. Each column is 100 SVG units
// wide, and its stop uses the same height percentage as the curve endpoint.
function LandscapeRoad({ heights, open }: { heights: number[]; open: number }) {
  const width = heights.length * 100;
  const segments = heights.map((y, i) => {
    const x = i * 100;
    // Ease out of the turn on the left edge instead of bending at a sharp corner.
    if (i === 0) return `M0 0 C0 ${y * .6} 18 ${y} 50 ${y}`;
    return `C${x} ${heights[i - 1]} ${x} ${y} ${x + 50} ${y}`;
  });
  const last = heights.at(-1) ?? 50;
  segments.push(`C${width - 18} ${last} ${width} ${last + (100 - last) * .4} ${width} 100`);
  return <svg className={styles.landscapeRoad} viewBox={`0 0 ${width} 100`} preserveAspectRatio="none" aria-hidden="true">
    <RoadPaint d={segments.join(" ")} progress={segments.slice(0, Math.max(0, open)).join(" ")} />
  </svg>;
}

function Gate({ position, locked, latest }: { position: number; locked: boolean; latest: boolean }) {
  const Lock = locked ? LockKeyhole : LockOpen;
  return <div className={styles.gate}
    data-locked={locked || undefined} aria-current={latest ? "step" : undefined}>
    {latest && <Image src="/brand/elxie-happy.svg" alt="ELXIE" width={54} height={41} unoptimized />}
    <span>{trailStops[position].name}{position === 0 && " · Pat ELXIE’s head"}</span>
    <Lock size={20} aria-hidden="true" />
    <span className="sr-only">{locked ? "Locked" : latest ? "You’re here" : "Unlocked"}</span>
  </div>;
}

export default function AdventurePage() {
  const { stops, current, simulated, journal } = useAdventureProgress();
  const map = useRef<HTMLElement>(null);
  const previous = useRef(current);
  useEffect(() => {
    if (previous.current !== current) map.current?.querySelector('[aria-current="step"]')?.scrollIntoView({ block: "center" });
    previous.current = current;
  }, [current]);
  const latestStop = trailStops[current];
  const starsLabel = simulated ? "test stars" : "stars";
  return <main ref={map} className={`elxie-page elxie-sky-bg ${styles.page}`}><div className={`elxie-content elxie-stack ${styles.content}`}>
    <div className="elxie-modal-heading">
      <h1 className={`elxie-title ${styles.title}`}>Adventure</h1>
      <StatusPill tone="warning" icon={<Star />}>{journal ? `${journal.stars} ${!simulated && journal.stars === 1 ? "star" : starsLabel}` : "Stars unavailable"}</StatusPill>
    </div>
    <p className="sr-only">{simulated ? "Simulation · " : ""}Follow ELXIE to {latestStop.id ? `mission ${latestStop.id}` : latestStop.name}. Browse chapters to preview all {missionCount} missions.</p>
    <GlossyButton href="/playground" icon="map">Browse chapters</GlossyButton>
    <div className={styles.map}>
      <Gate position={0} locked={false} latest={current === 0} />
      {chapters.map(chapter => {
        const offset = trailStops.findIndex(stop => stop.id === chapter.missions[0].id);
        const points = chapter.missions.map((_, i) =>
          Math.round(50 + 21 * Math.sin((i + 1) * 2 * Math.PI / (chapter.missions.length + 1))));
        const heights = chapter.missions.map((_, i) => i % 2 ? 53 : 32);
        const milestone = offset + chapter.missions.length;
        const open = stops.slice(offset, milestone).findLastIndex(score => score !== undefined) + 1;
        const milestoneOpen = stops[milestone] !== undefined;
        return <section key={chapter.number} className={styles.chapter} data-chapter={chapter.number} data-locked={open === 0 || undefined}>
          <div className={styles.region}>
            <Connector className={styles.entry} active={open > 0} />
            <Link href={`/adventure/${chapter.number}`} className={styles.header}>
              <div><h2>Adventure {chapter.number} · {chapter.title}</h2>
                <small>{chapter.theme} · {chapter.missions.length} missions</small>
              </div>
              <ArrowRight size={20} aria-hidden="true" />
            </Link>
            <div className={styles.trail}>
              <Road points={points} open={open} />
              <LandscapeRoad heights={heights} open={open} />
              <ol>
                {chapter.missions.map((mission, index) => {
                  const position = offset + index;
                  const locked = stops[position] === undefined;
                  const latest = position === current;
                  const stars = journal?.scores.get(mission.id) ?? 0;
                  const Lock = locked ? LockKeyhole : LockOpen;
                  const x = points[index];
                  const contents = <>
                    <span className={styles.number}>
                      <span className={styles.stars} aria-hidden="true">
                        {[1, 2, 3].map(n => <Star key={n} size={16} fill={n <= stars ? "#ffda37" : "white"}
                          color={n <= stars ? "#ac6200" : "#687f91"} />)}
                      </span>
                      {latest ? <Image src="/brand/elxie-happy.svg" alt="" width={70} height={53} unoptimized /> : mission.id}
                      <span className={styles.lock}><Lock size={15} strokeWidth={3} aria-hidden="true" /></span>
                    </span>
                    <div className={styles.label}>
                      <strong>{latest && `${mission.id} · `}{mission.name}</strong>
                      <small>{locked ? (stars ? `Locked · ${stars} of 3 ${starsLabel}` : "Locked")
                        : latest ? "You’re here" : mission.challenge ? "Big challenge" : locationLabel[mission.where]}</small>
                    </div>
                  </>;
                  return <li key={mission.id} data-right={x >= 50 || undefined} style={{ "--x": `${x}%`, "--y": `${heights[index]}%` } as CSSProperties}>
                    {locked ? <div className={styles.stop} data-locked>{contents}</div> :
                      <Link href={`/adventure/${mission.id}`} className={styles.stop}
                        aria-current={latest ? "step" : undefined}
                        aria-label={`${mission.id} ${mission.name}, ${latest ? "current mission" : "unlocked"}, ${journal ? `${stars} of 3 ${starsLabel}` : "stars unavailable"}`}>
                        {contents}
                      </Link>}
                    {(index === 0 || index === chapter.missions.length - 2) &&
                      <TrailFriend owl={(index === 0) === (chapter.number % 2 === 1)} right={x < 50} />}
                  </li>;
                })}
              </ol>
            </div>
            <Connector className={styles.exit} active={milestoneOpen} />
          </div>
          <Gate position={milestone} locked={!milestoneOpen} latest={current === milestone} />
        </section>;
      })}
    </div>
    <GlossyButton href="/journal" icon="journal">My Explorer Journal</GlossyButton>
  </div></main>;
}
