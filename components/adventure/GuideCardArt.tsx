import type { ReactNode } from "react";
import { Arrow, Check, Robot, STAR, Stars } from "./GuideArt";
import styles from "./GuideMission.module.css";

// The Star Guide's Adventure 2 pictures, on the same 340 × 300 canvas as GuideArt.
type CardKind = "forward" | "left" | "right" | "spin" | "beep" | "happy" | "go" | "oops" | "secret";
type Goal = { square: number; icon: ReactNode; tint: string };
type Route = { squares: number[]; color: string };

const TURN = <><path d="M9 17V3Q9 -7 -1 -7H-7" fill="none" stroke="white" strokeWidth="7" /><path d="M-6 -18V4L-19 -7Z" fill="white" /></>;
const CARDS: Record<CardKind, { label: string; color: string; icon: ReactNode }> = {
  forward: { label: "Forward", color: "#2f7de1", icon: <path d="M0 -18 16 -1H7V18H-7V-1H-16Z" fill="white" /> },
  left: { label: "Left", color: "#7d4fd0", icon: TURN },
  right: { label: "Right", color: "#0c8f8a", icon: <g transform="scale(-1 1)">{TURN}</g> },
  spin: { label: "Spin", color: "#d9560d", icon: <>
    <path d="M9 -10A14 14 0 1 1 -9 -10" fill="none" stroke="white" strokeWidth="6" strokeLinecap="round" />
    <path d="M-17 -17 0 -18 -4 -2Z" fill="white" />
  </> },
  beep: { label: "Beep", color: "#ad7a00", icon: <>
    <path d="M-17 -6H-10L-1 -14V14L-10 6H-17Z" fill="white" />
    <path d="M5 -7a10 10 0 0 1 0 14M11 -13a18 18 0 0 1 0 26" fill="none" stroke="white" strokeWidth="4" strokeLinecap="round" />
  </> },
  happy: { label: "Happy", color: "#db3985", icon: <>
    <circle r="17" fill="white" />
    <path d="M-10 -3q3.5 -6 7 0M3 -3q3.5 -6 7 0" fill="none" stroke="#db3985" strokeWidth="3" strokeLinecap="round" />
    <path d="M-9 3H9A9 9 0 0 1 -9 3Z" fill="#db3985" />
  </> },
  go: { label: "GO", color: "#1f9444", icon: <path d="M-11 -16 17 0 -11 16Z" fill="white" /> },
  oops: { label: "OOPS", color: "#5d6b7e", icon:
    <path d="M-6 -15 -16 -5 -6 5M-15 -5H4A9 9 0 0 1 4 14H1" fill="none" stroke="white" strokeWidth="5.5" strokeLinecap="round" strokeLinejoin="round" /> },
  secret: { label: "", color: "#4b3ca7", icon: <text y="12" className={styles.secret}>?</text> },
};
const SECRET_RUN: CardKind[] = ["secret", "secret", "secret", "go"];

const CAKE = <g>
  <path d="M0 -17V-8" stroke="#2f7de1" strokeWidth="4" /><path d="M0 -23Q4 -18 0 -16 -4 -18 0 -23Z" fill="#f58a24" />
  <path d="M-14 0H14V14H-14Z" fill="#f59ac0" />
  <path d="M-15 3V-5Q-15 -8 -12 -8H12Q15 -8 15 -5V3Q11 7 7.5 3 4 7 0 3 -4 7 -7.5 3 -11 7 -15 3Z" fill="white" stroke="#f3b6cd" />
  <path d="M-18 15H18" stroke="#8a97a8" strokeWidth="3" strokeLinecap="round" />
</g>;
const ROCK = <g stroke="#4b5768" strokeWidth="1.5" strokeLinejoin="round">
  <path d="M-16 13-11 -5 -3 -13 7 -11 16 13Z" fill="#7d8896" /><path d="M-3 -13-6 2 0 13M-6 2-14 5" fill="none" />
</g>;
const TARGET = <g><circle r="16" fill="#dc3340" /><circle r="11" fill="white" /><circle r="6" fill="#dc3340" /></g>;
const TOKEN = <g><circle r="15" fill="#ffc929" stroke="#d98a00" strokeWidth="3" /><text y="6">?</text></g>;
const GOLD_STAR = <path d={STAR} transform="scale(.85)" fill="#ffc929" stroke="#d98a00" strokeWidth="2.5" strokeLinejoin="round" />;

const cakeGoal: Goal[] = [{ square: 2, icon: CAKE, tint: "#ffdbe8" }];
const starGoal: Goal[] = [{ square: 5, icon: GOLD_STAR, tint: "#fff0b8" }];
const rockGoals: Goal[] = [{ square: 10, icon: ROCK, tint: "#fbd3d0" }, { square: 11, icon: TARGET, tint: "#d9f3dc" }];
const cakeRoute: Route[] = [{ squares: [14, 10, 6, 2], color: "#db3985" }];
const turnRoute: Route = { squares: [14, 10, 6, 5], color: "#d9560d" };
const facingUpRoute: Route = { squares: [14, 13, 9, 5], color: "#7d4fd0" };
const rockRoute: Route[] = [{ squares: [14, 15, 11], color: "#0c8f8a" }];

const CELL = 44;
const center = (square: number) => ({ x: ((square - 1) % 4 + .5) * CELL, y: (Math.floor((square - 1) / 4) + .5) * CELL });

function Card({ kind, x, y, scale = 1, label = false, glow = false }:
  { kind: CardKind; x: number; y: number; scale?: number; label?: boolean; glow?: boolean }) {
  const card = CARDS[kind];
  return <g transform={`translate(${x} ${y}) scale(${scale})`}>
    {glow && <rect x="-36" y="-44" width="72" height="88" rx="13" fill="#ffe08a" stroke="#d98a00" strokeWidth="3" />}
    <rect x="-30" y="-38" width="60" height="76" rx="9" fill={card.color} stroke="white" strokeWidth="3" />
    <g transform={label && card.label ? "translate(0 -9)" : undefined}>{card.icon}</g>
    {label && <text y="29" className={styles.cardLabel}>{card.label}</text>}
  </g>;
}

/** Cards side by side, centred on cx; glow marks the ones to notice. */
function CardRow({ kinds, y, cx = 170, scale = 1, gap = 7, label, glow = [] }:
  { kinds: CardKind[]; y: number; cx?: number; scale?: number; gap?: number; label?: boolean; glow?: number[] }) {
  return <g>{kinds.map((kind, index) => <Card key={index} kind={kind} y={y} scale={scale} label={label} glow={glow.includes(index)}
    x={cx + (index - (kinds.length - 1) / 2) * (60 * scale + gap)} />)}</g>;
}

/** ELXIE from above, facing up. */
export function TopRobot({ x, y, scale = 1 }: { x: number; y: number; scale?: number }) {
  return <g transform={`translate(${x} ${y}) scale(${scale})`}>
    <rect x="-16" y="-7" width="32" height="17" rx="3" fill="#1e2532" />
    <rect x="-13" y="-12" width="26" height="26" rx="8" fill="#f08c2b" />
    <rect x="-9" y="-15" width="18" height="30" rx="8" fill="white" stroke="#d6dce4" />
    <rect x="-7" y="-11" width="14" height="10" rx="4" fill="#172b40" />
    <path d="M-4.5 -5q1.5 -2.5 3 0M1.5 -5q1.5 -2.5 3 0" fill="none" stroke="#58b4ff" strokeWidth="1.3" strokeLinecap="round" />
  </g>;
}

function RouteLine({ squares, color }: Route) {
  const points = squares.map(center);
  const end = points[points.length - 1], before = points[points.length - 2];
  const dx = Math.sign(end.x - before.x), dy = Math.sign(end.y - before.y);
  const tip = { x: end.x - dx * 22, y: end.y - dy * 22 };
  const line = [...points.slice(0, -1), tip].map(({ x, y }) => `${x} ${y}`).join("L");
  return <g>
    <path d={`M${line}`} fill="none" stroke="white" strokeWidth="9" strokeLinejoin="round" />
    <path d={`M${line}`} fill="none" stroke={color} strokeWidth="6" strokeLinejoin="round" />
    <path d="M0 -10 10 6H-10Z" fill={color} stroke="white" strokeWidth="1.5"
      transform={`translate(${tip.x} ${tip.y}) rotate(${Math.atan2(dx, -dy) * 180 / Math.PI})`} />
  </g>;
}

/** The 16-square play mat with ELXIE on its start square, 14. */
function Mat({ x = 82, y = 14, scale = 1, goals = [], routes = [] }:
  { x?: number; y?: number; scale?: number; goals?: Goal[]; routes?: Route[] }) {
  const start = center(14);
  return <g transform={`translate(${x} ${y}) scale(${scale})`}>
    <rect x="-7" y="-7" width="190" height="190" rx="10" fill="#172b40" />
    {Array.from({ length: 16 }, (_, index) => {
      const { x: cx, y: cy } = center(index + 1);
      const tint = goals.find(goal => goal.square === index + 1)?.tint;
      return <rect key={index} x={cx - 21} y={cy - 21} width="42" height="42" rx="3"
        fill={tint ?? ((index + Math.floor(index / 4)) % 2 ? "white" : "#e6eef7")} />;
    })}
    {goals.map(({ square, icon }) => <g key={square} transform={`translate(${center(square).x} ${center(square).y + 2})`}>{icon}</g>)}
    {routes.map(route => <RouteLine key={route.color} {...route} />)}
    <TopRobot x={start.x} y={start.y + 3} />
    {Array.from({ length: 16 }, (_, index) => <text key={index} className={styles.square}
      x={center(index + 1).x - 18} y={center(index + 1).y - 10}>{index + 1}</text>)}
  </g>;
}

function DiscoBall({ x }: { x: number }) {
  return <g transform={`translate(${x} 70)`} fill="none" stroke="#172b40" strokeWidth="1.5">
    <path d="M0 -60V-28" strokeWidth="3" />
    <circle r="28" fill="#c9d6f5" strokeWidth="3" /><ellipse rx="12" ry="28" />
    <path d="M0 -28V28M-28 0H28M-24 -14H24M-24 14H24" />
  </g>;
}

/** An open hand, fingers up until turned. */
export function Hand({ x, y, turn = 0, scale = 1, fill = "white", nudge = false }:
  { x: number; y: number; turn?: number; scale?: number; fill?: string; nudge?: boolean }) {
  const fingers = "M-10 -8V-26M-2 -8V-32M6 -8V-31M14 -8V-24M-12 6-22 -5";
  const palm = "M-13 -11H17V2Q17 15 4 15H0Q-8 15 -13 7Z";
  return <g transform={`translate(${x} ${y}) rotate(${turn}) scale(${scale})`}><g className={nudge ? styles.nudge : undefined}>
    <g stroke="#172b40" strokeLinecap="round" strokeLinejoin="round"><path d={fingers} strokeWidth="12" /><path d={palm} strokeWidth="5" /></g>
    <path d={fingers} stroke={fill} strokeWidth="7" strokeLinecap="round" /><path d={palm} fill={fill} />
  </g></g>;
}

export function Pill({ x, y, width, color, children }: { x: number; y: number; width: number; color: string; children: ReactNode }) {
  return <g><rect x={x - width / 2} y={y - 13} width={width} height="26" rx="13" fill={color} />
    <text x={x} y={y + 5} className={styles.pill}>{children}</text></g>;
}

export function FirstDanceArt() {
  return <svg viewBox="0 0 340 300" aria-hidden="true">
    <DiscoBall x={48} /><DiscoBall x={292} /><Robot x={100} y={46} width={140} />
    <CardRow kinds={["spin", "beep", "happy", "go"]} y={202} label />
    <text x="170" y="275">3 action cards, then GO</text>
  </svg>;
}

export function SwapActionArt() {
  return <svg viewBox="0 0 340 300" aria-hidden="true">
    <text x="170" y="30">First dance</text>
    <CardRow kinds={["spin", "beep", "happy"]} y={78} scale={.95} gap={12} label />
    <text x="170" y="145">New dance</text>
    <CardRow kinds={["spin", "beep", "beep"]} y={198} scale={.95} gap={12} label glow={[2]} />
    <text x="170" y="275">Swap one card for another</text>
  </svg>;
}

export function FiveCardDanceArt() {
  return <svg viewBox="0 0 340 300" aria-hidden="true">
    <Stars spots={[{ x: 48, y: 52 }, { x: 292, y: 52 }, { x: 78, y: 108, scale: .6 }, { x: 262, y: 108, scale: .6 }]} />
    <Robot x={105} y={24} width={130} />
    <CardRow kinds={["spin", "beep", "happy", "beep", "spin"]} y={176} scale={.94} label />
    {[1, 2, 3, 4, 5].map(slot => <text key={slot} x={170 + (slot - 3) * 63.4} y="238">{slot}</text>)}
    <text x="170" y="275">All 5 slots full</text>
  </svg>;
}

export function RemixArt() {
  return <svg viewBox="0 0 340 300" aria-hidden="true">
    <text x="40" y="62">First</text>
    <CardRow kinds={["beep", "happy", "go", "oops"]} y={56} cx={208} scale={.9} label />
    <text x="170" y="122">Mix the order</text>
    <Arrow x={170} y={148} turn={180} scale={.5} tone="teal" />
    <text x="40" y="214">Remix</text>
    <CardRow kinds={["happy", "beep", "go"]} y={208} cx={177.5} scale={.9} label />
    <text x="170" y="277">Same cards, new order, use OOPS once</text>
  </svg>;
}

export function FiveAndFiveArt() {
  return <svg viewBox="0 0 340 300" aria-hidden="true">
    <text x="170" y="26">First: 5 cards</text>
    <CardRow kinds={["beep", "happy", "spin", "beep", "happy"]} y={74} scale={.94} label />
    <Arrow x={170} y={130} turn={180} scale={.42} tone="teal" />
    <CardRow kinds={["happy", "beep", "spin", "happy", "beep"]} y={186} scale={.94} label />
    <text x="170" y="248">Remix: 5 cards</text>
    <text x="170" y="278">Every slot full, both times</text>
  </svg>;
}

export function TwoSetsArt() {
  const sets: { cx: number; first: CardKind[] }[] = [{ cx: 87, first: ["beep", "happy"] }, { cx: 253, first: ["beep", "spin"] }];
  return <svg viewBox="0 0 340 300" aria-hidden="true">
    {sets.map(({ cx, first }, index) => <g key={cx}>
      <rect x={cx - 77} y="18" width="154" height="226" rx="16" fill="white" />
      <text x={cx} y="44">Card set {index + 1}</text>
      <CardRow kinds={first} y={92} cx={cx} label />
      <Arrow x={cx} y={146} turn={180} scale={.42} tone="teal" />
      <CardRow kinds={[...first].reverse()} y={200} cx={cx} label />
    </g>)}
    <text x="170" y="277">2 remixes, 1 attempt</text>
  </svg>;
}

export function ReachCakeArt() {
  return <svg viewBox="0 0 340 300" aria-hidden="true">
    <Mat goals={cakeGoal} routes={cakeRoute} />
    <CardRow kinds={["forward", "forward", "forward", "go"]} y={246} scale={.8} />
  </svg>;
}

export function HappyEndArt() {
  return <svg viewBox="0 0 340 300" aria-hidden="true">
    <Mat goals={cakeGoal} routes={cakeRoute} />
    <CardRow kinds={["forward", "forward", "forward", "happy", "go"]} y={246} scale={.8} glow={[3]} />
  </svg>;
}

export function HappyBothEndsArt() {
  return <svg viewBox="0 0 340 300" aria-hidden="true">
    <Mat goals={cakeGoal} routes={cakeRoute} />
    <CardRow kinds={["happy", "forward", "forward", "forward", "happy", "go"]} y={246} scale={.77} glow={[0, 4]} />
  </svg>;
}

export function MakeGuessArt() {
  return <svg viewBox="0 0 340 300" aria-hidden="true">
    <CardRow kinds={SECRET_RUN} y={56} scale={.95} label />
    <Robot x={110} y={102} width={120} />
    <text x="170" y="216">Was your guess right?</text>
    {[{ x: 88, title: "Yes!", stroke: "#1f9444" }, { x: 252, title: "Not this time", stroke: "#4b3ca7" }].map(({ x, title, stroke }) => <g key={x}>
      <rect x={x - 74} y="229" width="148" height="56" rx="16" fill="white" stroke={stroke} strokeWidth="4" />
      <text x={x} y="253">{title}</text><text x={x} y="273" className={styles.note}>star earned</text>
    </g>)}
  </svg>;
}

export function RightGuessArt() {
  return <svg viewBox="0 0 340 300" aria-hidden="true">
    <Mat x={16} y={34} scale={.9} goals={[{ square: 7, icon: TOKEN, tint: "#fff0b8" }]} />
    <Robot x={205} y={112} width={118} /><Hand x={262} y={72} turn={195} scale={1.05} nudge />
    <text x="95" y="226">Place your token</text><text x="264" y="226">Pat ELXIE’s head</text>
    <Pill x={170} y={260} width={150} color="#4b3ca7">within 8 seconds</Pill>
  </svg>;
}

export function TwoSecretsArt() {
  return <svg viewBox="0 0 340 300" aria-hidden="true">
    {[68, 182].map(y => <g key={y}>
      <rect x="12" y={y - 50} width="316" height="100" rx="16" fill="white" />
      <CardRow kinds={SECRET_RUN} y={y} cx={142} scale={.85} label />
      <Check x={290} y={y} />
    </g>)}
    <text x="170" y="270">2 right guesses, 2 different secrets</text>
  </svg>;
}

export function CatchStarArt() {
  return <svg viewBox="0 0 340 300" aria-hidden="true">
    <Mat goals={starGoal} routes={[turnRoute]} />
    <CardRow kinds={["forward", "forward", "left", "forward", "go"]} y={246} scale={.8} glow={[2]} />
  </svg>;
}

export function FinishFacingUpArt() {
  return <svg viewBox="0 0 340 300" aria-hidden="true">
    <TopRobot x={52} y={68} scale={1.6} /><text x="52" y="118">Facing</text><text x="52" y="138">up</text>
    <Mat x={112} goals={starGoal} routes={[facingUpRoute]} />
    <CardRow kinds={["left", "forward", "right", "forward", "forward", "go"]} y={246} scale={.77} />
  </svg>;
}

export function TwoRoutesArt() {
  return <svg viewBox="0 0 340 300" aria-hidden="true">
    <Mat x={87} scale={.94} goals={starGoal} routes={[facingUpRoute, turnRoute]} />
    <Pill x={86} y={212} width={78} color={facingUpRoute.color}>Route 1</Pill>
    <Pill x={258} y={212} width={78} color="#c44a06">Route 2</Pill>
    <CardRow kinds={["left", "forward", "right", "forward", "forward"]} y={256} cx={86} scale={.48} gap={3} />
    <CardRow kinds={["forward", "forward", "left", "forward"]} y={256} cx={258} scale={.48} gap={3} />
  </svg>;
}

export function GoAroundArt() {
  return <svg viewBox="0 0 340 300" aria-hidden="true">
    <Mat goals={rockGoals} routes={rockRoute} />
    <CardRow kinds={["right", "forward", "left", "forward", "go"]} y={246} scale={.8} />
  </svg>;
}

export function CelebrateArt() {
  return <svg viewBox="0 0 340 300" aria-hidden="true">
    <Mat goals={rockGoals} routes={rockRoute} />
    <CardRow kinds={["right", "forward", "left", "forward", "beep", "go"]} y={246} scale={.77} glow={[4]} />
  </svg>;
}

export function ChangeCelebrationArt() {
  return <svg viewBox="0 0 340 300" aria-hidden="true">
    <Mat x={96} scale={.84} goals={rockGoals} routes={rockRoute} />
    <text x="70" y="192">Before</text><text x="238" y="192">Next time</text>
    <Card kind="beep" x={70} y={244} scale={.9} label />
    <Arrow x={130} y={244} turn={90} scale={.55} tone="ink" />
    <Card kind="happy" x={194} y={244} scale={.9} label glow />
    <text x="239" y="250">or</text>
    <Card kind="spin" x={284} y={244} scale={.9} label glow />
  </svg>;
}
