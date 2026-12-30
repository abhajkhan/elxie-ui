import type { ReactNode } from "react";
import { Arrow, Check, Robot, Stars } from "./GuideArt";
import { Hand, Pill, TopRobot } from "./GuideCardArt";
import styles from "./GuideMission.module.css";

// The Star Guide's Adventure 3 pictures, on the same 340 × 300 canvas as GuideArt.
type Spot = { x: number; y: number; scale?: number };
export type Command = "STOP" | "BACK" | "HAPPY" | "BEEP" | "SPIN" | "GO";
type Panel = { title: string; body: ReactNode };

const SKIN = "#ffd27a";
const COMMAND_COLORS: Record<Command, string> = {
  STOP: "#dc3340", BACK: "#2468c4", HAPPY: "#c92d75", BEEP: "#8f6500", SPIN: "#c44a06", GO: "#1a7f39",
};
const SCENES: { scene: string; fits: Command[] }[] = [
  { scene: "A monster!", fits: ["BACK", "SPIN"] },
  { scene: "Rock ahead", fits: ["STOP", "BACK"] },
  { scene: "A friend!", fits: ["HAPPY", "BEEP"] },
  { scene: "Sleepy cat", fits: ["STOP", "BEEP"] },
  { scene: "Clear road", fits: ["GO"] },
];

export function Cross({ x, y, scale = 1 }: Spot) {
  return <g transform={`translate(${x} ${y}) scale(${scale})`}>
    <circle r="24" className={styles.red} stroke="white" strokeWidth="3" />
    <path d="M-8 -8 8 8M8 -8-8 8" stroke="white" strokeWidth="5.5" strokeLinecap="round" />
  </g>;
}

export function Stopwatch({ x, y, time, unit, scale = 1 }: Spot & { time: string; unit?: string }) {
  return <g transform={`translate(${x} ${y}) scale(${scale})`}>
    <path d="M0 -54V-40M-12 -55H12" stroke="#172b40" strokeWidth="7" strokeLinecap="round" />
    <circle r="38" fill="white" stroke="#172b40" strokeWidth="6" />
    <text y={unit ? 6 : 10} className={styles.time}>{time}</text>
    {unit && <text y="23" className={styles.note}>{unit}</text>}
  </g>;
}

/** ELXIE's own little screen. */
export function Screen({ x, y, width, children }: { x: number; y: number; width: number; children: ReactNode }) {
  return <g>
    <rect x={x - width / 2} y={y - 17} width={width} height="34" rx="6" fill="#0b1118" stroke="#34475e" strokeWidth="3" />
    <text x={x} y={y + 5} className={styles.screen}>{children}</text>
  </g>;
}

/** White cards side by side, joined by a bar or by arrows. */
export function Panels({ panels, y = 34, height = 190, link }:
  { panels: Panel[]; y?: number; height?: number; link?: "bar" | "arrow" }) {
  const gap = link === "arrow" ? 30 : 14;
  const width = (316 - gap * (panels.length - 1)) / panels.length;
  return <g>{panels.map(({ title, body }, index) => {
    const x = 12 + index * (width + gap) + width / 2;
    return <g key={title}>
      {index > 0 && link === "bar" && <path d={`M${x - width / 2 - gap - 2} ${y + height / 2}h${gap + 4}`} className={styles.link} />}
      {index > 0 && link === "arrow" && <Arrow x={x - width / 2 - gap / 2} y={y + height / 2} turn={90} scale={.42} tone="ink" />}
      <g transform={`translate(${x} ${y})`}>
        <rect x={-width / 2} width={width} height={height} rx="16" fill="white" />
        <text y="30">{title}</text>{body}
      </g>
    </g>;
  })}</g>;
}

export function CommandPill({ x, y, name, width = 74 }: { x: number; y: number; name: Command; width?: number }) {
  return <Pill x={x} y={y} width={width} color={COMMAND_COLORS[name]}>{name}</Pill>;
}

export function Checks({ y, count = 3, gap = 40, scale = .7 }: { y: number; count?: number; gap?: number; scale?: number }) {
  return <g>{Array.from({ length: count }, (_, index) =>
    <Check key={index} x={(index - (count - 1) / 2) * gap} y={y} scale={scale} />)}</g>;
}

function Book({ x, y, scale = 1 }: Spot) {
  return <g transform={`translate(${x} ${y}) scale(${scale})`}>
    <rect x="-22" y="-30" width="44" height="60" rx="5" className={styles.blue} stroke="#172b40" strokeWidth="3" />
    <path d="M-13 -29V29" stroke="#172b40" strokeWidth="3" /><rect x="-5" y="-18" width="19" height="11" rx="2" fill="white" />
  </g>;
}

function Bear({ x, y, scale = 1 }: Spot) {
  return <g transform={`translate(${x} ${y}) scale(${scale})`} fill="#a8622c" stroke="#6d3b14" strokeWidth="2">
    <circle cx="-17" cy="-35" r="9" /><circle cx="17" cy="-35" r="9" />
    <circle cx="-23" cy="16" r="9" /><circle cx="23" cy="16" r="9" />
    <circle cx="-13" cy="36" r="11" /><circle cx="13" cy="36" r="11" />
    <ellipse cy="17" rx="22" ry="24" /><circle cy="-20" r="23" />
    <ellipse cy="19" rx="12" ry="14" fill="#eac898" stroke="none" /><ellipse cy="-12" rx="11" ry="8" fill="#eac898" stroke="none" />
    <circle cx="-9" cy="-24" r="2.5" fill="#172b40" stroke="none" /><circle cx="9" cy="-24" r="2.5" fill="#172b40" stroke="none" />
    <path d="M-4 -15H4L0 -11Z" fill="#172b40" stroke="none" />
  </g>;
}

/** ELXIE from above, facing right, hearing a hand in front of it. */
function HandInFront({ x, y }: Spot) {
  return <g transform={`translate(${x} ${y})`}>
    <g transform="rotate(90)"><TopRobot x={0} y={0} scale={2.6} /></g>
    <path d="M52 -14a22 22 0 0 1 0 28M63 -23a36 36 0 0 1 0 46M74 -32a50 50 0 0 1 0 64" fill="none" stroke="#7d4fd0" strokeWidth="5" strokeLinecap="round" />
    <Hand x={122} y={10} scale={1.35} fill={SKIN} />
  </g>;
}

/** ELXIE's question on its screen, and a pat on the head for yes. */
export function PatForYes({ question, y }: { question: string; y: number }) {
  return <g>
    <Screen x={104} y={y - 10} width={184}>{question}</Screen>
    <text x="104" y={y + 32}>Pat for yes</text>
    <Robot x={211} y={y - 34} width={112} /><Hand x={267} y={y - 50} turn={195} scale={.9} fill={SKIN} nudge />
  </g>;
}

function DifferentThings({ question }: { question: string }) {
  return <svg viewBox="0 0 340 300" aria-hidden="true">
    <Hand x={92} y={72} scale={1.35} fill={SKIN} />
    <Arrow x={170} y={62} turn={90} tone="ink" delay={0} />
    <Book x={248} y={62} scale={1.15} />
    <PatForYes question={question} y={224} />
  </svg>;
}

export function ThreeSurprisesArt() {
  return <svg viewBox="0 0 340 300" aria-hidden="true">
    {[1, 2, 3].map(time => <g key={time} transform={`translate(${time * 106 - 42} 0)`}>
      <text y="70" className={styles.count}>{time}</text>
      <Robot x={-48} y={88} width={96} mood="excited" />
      <Check x={0} y={204} />
    </g>)}
    <text x="170" y="274">3 stops</text>
  </svg>;
}

export function LongPeekabooArt() {
  return <svg viewBox="0 0 340 300" aria-hidden="true">
    <HandInFront x={64} y={128} />
    <Stopwatch x={284} y={134} time="3" unit="sec" scale={1.15} />
    <text x="170" y="270">Hold it there… then away!</text>
  </svg>;
}

export function TwoThingsArt() {
  return <DifferentThings question="2 different things?" />;
}

export function WinGameArt() {
  return <svg viewBox="0 0 340 300" aria-hidden="true">
    {[1, 2, 3, 4, 5, 6].map(round => <g key={round} transform={`translate(${64 + (round - 1) % 3 * 106} ${round > 3 ? 172 : 60})`}>
      {round === 4 ? <Cross x={0} y={0} scale={1.15} /> : <Check x={0} y={0} scale={1.15} />}
      <text y="52">Round {round}</text>
    </g>)}
    <text x="170" y="277">5 out of 6 wins</text>
  </svg>;
}

export function FreezeBackwardArt() {
  return <svg viewBox="0 0 340 300" aria-hidden="true">
    <text x="58" y="94" className={styles.orangeText}>Backward</text>
    <Arrow x={56} y={140} turn={-90} scale={1.1} tone="orange" delay={0} />
    <HandInFront x={156} y={140} />
    <text x="170" y="270">Freeze it on the way back</text>
  </svg>;
}

export function TwoGamesArt() {
  return <svg viewBox="0 0 340 300" aria-hidden="true">
    <Panels link="bar" panels={[1, 2].map(game => ({ title: `Game ${game}`, body: <>
      <text y="72">5 or 6 right</text><Check x={0} y={128} scale={1.3} />
    </> }))} />
    <text x="170" y="268">No lost game in between</text>
  </svg>;
}

export function StopRuleArt() {
  return <svg viewBox="0 0 340 300" aria-hidden="true">
    <Pill x={92} y={48} width={164} color="#5a2c92">IF thing in front</Pill>
    <Arrow x={192} y={48} turn={90} scale={.42} tone="ink" />
    <Pill x={266} y={48} width={112} color={COMMAND_COLORS.STOP}>THEN STOP</Pill>
    <HandInFront x={64} y={154} /><Check x={284} y={154} scale={1.3} />
    <text x="170" y="270">Only STOP wins stars here</text>
  </svg>;
}

export function StopAgainArt() {
  return <svg viewBox="0 0 340 300" aria-hidden="true">
    <Panels link="arrow" panels={[1, 2].map(run => ({ title: `Run ${run}`, body: <>
      <CommandPill x={0} y={68} name="STOP" /><Check x={0} y={132} scale={1.3} />
    </> }))} />
    <text x="170" y="268">Pick STOP before each run</text>
  </svg>;
}

export function DifferentThingArt() {
  return <DifferentThings question="A different thing?" />;
}

export function StoryArt() {
  return <svg viewBox="0 0 340 300" aria-hidden="true">
    {SCENES.map(({ scene, fits }, index) => <g key={scene} transform={`translate(0 ${38 + index * 49})`}>
      <rect x="12" y="-20" width="316" height="40" rx="12" fill="white" />
      <text x="26" y="6" className={styles.scene}>{scene}</text>
      {fits.map((name, place) => <CommandPill key={name} x={202 + place * 82} y={0} name={name} />)}
    </g>)}
    <text x="170" y="286">Solve any 3 scenes</text>
  </svg>;
}

export function AnotherIdeaArt() {
  return <svg viewBox="0 0 340 300" aria-hidden="true">
    <text x="170" y="34">A monster!</text>
    <CommandPill x={74} y={76} name="BACK" /><Check x={134} y={76} scale={.8} />
    <Arrow x={177} y={76} turn={90} scale={.42} tone="ink" />
    <CommandPill x={238} y={76} name="SPIN" /><Check x={298} y={76} scale={.8} />
    <PatForYes question="Another idea?" y={208} />
  </svg>;
}

export function QuickThinkerArt() {
  return <svg viewBox="0 0 340 300" aria-hidden="true">
    <Panels link="bar" y={44} height={132} panels={[1, 2, 3].map(scene => ({ title: `Scene ${scene}`, body: <>
      <Check x={0} y={68} /><text y="116">1st try</text>
    </> }))} />
    <Stars spots={[{ x: 116, y: 219, scale: .75 }, { x: 170, y: 214 }, { x: 224, y: 219, scale: .75 }]} />
    <text x="170" y="270">3 in a row</text>
  </svg>;
}

export function ThreeCatchesArt() {
  return <svg viewBox="0 0 340 300" aria-hidden="true">
    <Bear x={48} y={140} /><Robot x={78} y={96} width={122} />
    {[0, 1, 2].map(index => <g key={index} transform={`translate(${222 + index * 44} 0)`}>
      <Hand x={0} y={124} scale={.78} fill={SKIN} /><Check x={0} y={176} scale={.75} />
    </g>)}
    <text x="170" y="262">Caught 3 times</text>
  </svg>;
}

export function NewPlanArt() {
  return <svg viewBox="0 0 340 300" aria-hidden="true">
    <Panels link="arrow" panels={(["STOP", "BEEP"] as const).map((name, index) => ({ title: `Guard ${index + 1}`, body: <>
      <CommandPill x={0} y={72} name={name} /><Checks y={132} />
    </> }))} />
    <text x="170" y="268">3 catches, then 3 more</text>
  </svg>;
}

export function GuardMinuteArt() {
  return <svg viewBox="0 0 340 300" aria-hidden="true">
    <Stopwatch x={92} y={138} time="1:00" scale={1.7} />
    <Robot x={186} y={62} width={130} />
    <g transform="translate(251 192)"><Checks y={0} gap={44} scale={.8} /></g>
    <text x="170" y="268">1 minute and 3 catches</text>
  </svg>;
}
