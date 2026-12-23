"use client";

import { type CSSProperties, useEffect, useRef } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Blocks, Check, createLucideIcon, Hand, IdCard, LockKeyhole, LockOpen, MailOpen, Sparkles, Star, type LucideIcon } from "lucide-react";
import { chapters, locationLabel, missionCount, trailStops } from "@/data/adventures";
import { StatusPill } from "@/components/ui/primitives";
import { GlossyButton } from "@/components/ui/GlossyButton";
import { useAdventureProgress } from "@/components/adventure/useAdventureProgress";
import styles from "./trail.module.css";

const InsertCard = createLucideIcon("InsertCard", [
  ["rect", { x: "5", y: "2", width: "14", height: "8", rx: "2", key: "card" }],
  ["path", { d: "M12 13v5m-3-3 3 3 3-3", key: "arrow" }],
  ["path", { d: "M4 22h16", key: "slot" }],
]);

const milestoneDisplays: Record<number, LucideIcon> = {
  1: InsertCard,
  2: Blocks,
  3: MailOpen,
  4: IdCard,
};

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
function Road({ points, filledSegments }: { points: number[]; filledSegments: number }) {
  const segments = points.map((x, i) => {
    const y = i * 100;
    if (i === 0) return `M50 0 C50 24 ${x} 12 ${x} 50`;
    const start = points[i - 1];
    return `C${start} ${y + 6} ${x} ${y - 6} ${x} ${y + 50}`;
  });
  const bottom = points.length * 100;
  segments.push(`C${points.at(-1)} ${bottom-12} 50 ${bottom-24} 50 ${bottom}`);
  return <svg className={styles.road} viewBox={`0 0 100 ${bottom}`} preserveAspectRatio="none" aria-hidden="true">
    <RoadPaint d={segments.join(" ")} progress={segments.slice(0, filledSegments).join(" ")} />
  </svg>;
}

// Desktop chapters form one continuous trail. Each column is 100 SVG units
// wide, and its stop uses the same height percentage as the curve endpoint.
function LandscapeRoad({ heights, filledSegments }: { heights: number[]; filledSegments: number }) {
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
    <RoadPaint d={segments.join(" ")} progress={segments.slice(0, filledSegments).join(" ")} />
  </svg>;
}

function Landmark({ title, display: Display, locked = false, latest, start, end }: {
  title: string;
  display: LucideIcon;
  locked?: boolean;
  latest: boolean;
  start?: boolean;
  end?: boolean;
}) {
  const Status = locked ? LockKeyhole : Check;
  return <div className={styles.landmark} data-locked={locked || undefined} data-start={start}
    data-end={end} aria-current={latest ? "step" : undefined}>
    <Connector className={styles.landmarkRoad} active={!locked} />
    <div className={styles.landmarkAvatar} aria-hidden="true">
      <Image className={styles.landmarkRobot} src="/brand/elxie-happy.svg" alt="" width={200} height={150} unoptimized />
      <span className={styles.landmarkDisplay}><Display strokeWidth={2.4} /></span>
      {!locked && <span className={styles.landmarkStars}>
        {[0, 1, 2, 3, 4].map(star => <Star key={star} size={16} />)}
      </span>}
    </div>
    <div className={styles.landmarkCaption}>
      <span className={styles.landmarkTitle}>{title}</span>
      {start
        ? <span className={styles.landmarkStatus}>Pat ELXIE’s head</span>
        : <span className={styles.landmarkStatus}><Status size={15} aria-hidden="true" />{locked ? "Locked" : "Unlocked"}</span>}
      {start && <span className="sr-only">Unlocked</span>}
    </div>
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
      <Landmark title={trailStops[0].name} display={Hand} latest={current === 0} start />
      {chapters.map(chapter => {
        const offset = trailStops.findIndex(stop => stop.id === chapter.missions[0].id);
        const points = chapter.missions.map((_, i) =>
          Math.round(50 + 21 * Math.sin((i + 1) * 2 * Math.PI / (chapter.missions.length + 1))));
        const heights = chapter.missions.map((_, i) => i % 2 ? 53 : 32);
        const milestone = offset + chapter.missions.length;
        const open = stops.slice(offset, milestone).findLastIndex(score => score !== undefined) + 1;
        const milestoneOpen = stops[milestone] !== undefined;
        // Both road drawings have one extra curve from the final mission to the milestone.
        const filledSegments = milestoneOpen ? chapter.missions.length + 1 : open;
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
              <Road points={points} filledSegments={filledSegments} />
              <LandscapeRoad heights={heights} filledSegments={filledSegments} />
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
          <Landmark title={chapter.milestone} display={milestoneDisplays[chapter.number]}
            locked={!milestoneOpen} latest={current === milestone} end={chapter.number === chapters.at(-1)?.number || undefined} />
        </section>;
      })}
    </div>
    <GlossyButton href="/journal" icon="journal">My Explorer Journal</GlossyButton>
  </div></main>;
}
