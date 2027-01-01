import { Arrow, Check, FinishFlag, Robot } from "./GuideArt";
import { Hand, Pill, TopRobot } from "./GuideCardArt";
import { Cross, Panels, PatForYes, Screen, Stopwatch } from "./GuideSenseArt";
import styles from "./GuideMission.module.css";

// The Star Guide's Adventure 4 pictures, on the same 340 × 300 canvas as GuideArt.
type Speed = "Slow" | "Medium" | "Fast";
type Spot = { x: number; y: number; scale?: number };

const SKIN = "#ffd27a";
const SPEED_COLORS: Record<Speed, string> = { Slow: "#1a7f39", Medium: "#8f6500", Fast: "#dc3340" };
const CURVY = "M24 214H72C118 214 98 88 148 88S196 172 236 172H300";

function Tape({ d, patch = false }: { d: string; patch?: boolean }) {
  return <path d={d} fill="none" stroke={patch ? "#b3225c" : "#172b40"} strokeWidth={patch ? 15 : 11} strokeLinejoin="round" />;
}

function Pad({ x, y, scale = 1 }: Spot) {
  return <rect x={x - 17 * scale} y={y - 17 * scale} width={34 * scale} height={34 * scale} fill="#172b40" />;
}

/** ELXIE from above. Turn 90 drives to the right. */
function Driver({ x, y, turn = 90, scale = 1.7 }: Spot & { turn?: number }) {
  return <g transform={`translate(${x} ${y}) rotate(${turn})`}><TopRobot x={0} y={0} scale={scale} /></g>;
}

function SpeedPill({ x, y, speed }: Spot & { speed: Speed }) {
  return <Pill x={x} y={y} width={78} color={SPEED_COLORS[speed]}>{speed}</Pill>;
}

/** A circle road with ELXIE at the top, and an arrow inside for the way round. */
function Circle({ x, y, radius, way, left = false }: { x: number; y: number; radius: number; way?: "clockwise" | "other"; left?: boolean }) {
  const inner = radius - 24;
  const color = way === "other" ? "#c44a06" : "#0a6ebd";
  return <g transform={`translate(${x} ${y})`}>
    <circle r={radius} fill="none" stroke="#172b40" strokeWidth="11" />
    {left ? <Robot x={radius - 32} y={-radius - 28} width={74} mood="confused" />
      : <Driver x={0} y={-radius} turn={way === "other" ? -90 : 90} scale={1.5} />}
    {way && <g transform={way === "other" ? "scale(-1 1)" : undefined}>
      <path d={`M0 ${-inner}A${inner} ${inner} 0 1 1 ${-inner} 0`} fill="none" stroke={color} strokeWidth="6" strokeLinecap="round" />
      <path d="M-12 2H12L0 -15Z" fill={color} transform={`translate(${-inner} -2)`} />
    </g>}
  </g>;
}

export function FollowThenLostArt() {
  return <svg viewBox="0 0 340 300" aria-hidden="true">
    <Stopwatch x={78} y={82} time="15" unit="sec" />
    <Tape d="M14 178H146" /><Driver x={78} y={178} scale={2} />
    <Arrow x={176} y={150} turn={90} scale={.6} tone="ink" delay={0} />
    <Robot x={204} y={76} width={118} mood="confused" />
    <Screen x={263} y={194} width={104}>I’m lost!</Screen>
    <text x="170" y="270">15 seconds, then lift</text>
  </svg>;
}

export function RoadblockArt() {
  return <svg viewBox="0 0 340 300" aria-hidden="true">
    <Panels panels={[
      { title: "Stop", body: <><Tape d="M-42 112H42" /><Driver x={-18} y={112} /><Hand x={28} y={118} fill={SKIN} /></> },
      { title: "Pat", body: <><Robot x={-42} y={88} width={84} /><Hand x={0} y={74} turn={195} scale={.8} fill={SKIN} nudge /></> },
      { title: "Go", body: <><Stopwatch x={0} y={90} time="5" unit="sec" scale={.72} /><Tape d="M-42 156H42" /><Driver x={0} y={156} /></> },
    ]} />
    <text x="170" y="268">Hand away, then pat its head</text>
  </svg>;
}

export function DifferentSpotArt() {
  return <svg viewBox="0 0 340 300" aria-hidden="true">
    <Tape d="M14 196C76 60 118 130 164 170S266 196 326 104" />
    <Driver x={62} y={122} turn={55} scale={1.9} /><Driver x={216} y={181} turn={88} scale={1.9} />
    {[{ x: 40, y: 72, spot: 1, className: styles.green }, { x: 216, y: 128, spot: 2, className: styles.orange }].map(({ x, y, spot, className }) =>
      <g key={spot} transform={`translate(${x} ${y})`}><circle r="17" className={className} /><text y="7" className={styles.sign}>{spot}</text></g>)}
    <Stopwatch x={284} y={68} time="15" unit="sec" scale={.9} />
    <text x="170" y="270">Start somewhere new</text>
  </svg>;
}

export function OneLapArt() {
  return <svg viewBox="0 0 340 300" aria-hidden="true">
    <Circle x={170} y={138} radius={88} />
    <text x="170" y="150" className={styles.count}>1 lap</text>
    <text x="170" y="274">All the way around</text>
  </svg>;
}

export function EachWayArt() {
  return <svg viewBox="0 0 340 300" aria-hidden="true">
    <Circle x={88} y={136} radius={62} way="clockwise" /><Circle x={252} y={136} radius={62} way="other" />
    <text x="170" y="262">One lap each way</text>
  </svg>;
}

export function ThreeLapsArt() {
  return <svg viewBox="0 0 340 300" aria-hidden="true">
    <Circle x={170} y={138} radius={88} />
    <text x="170" y="146" className={styles.count}>3</text><text x="170" y="172">laps</text>
    <text x="170" y="274">1, 2, 3… do not stop!</text>
  </svg>;
}

export function ReachFinishArt() {
  return <svg viewBox="0 0 340 300" aria-hidden="true">
    <Arrow x={128} y={112} turn={90} tone="orange" delay={0} />
    <g transform="translate(0 -44)"><FinishFlag x={270} scale={.85} /></g>
    <Tape d="M20 186H272" /><Pad x={272} y={186} scale={1.3} /><Driver x={76} y={186} scale={2.2} />
    <text x="170" y="268">Finish!</text>
  </svg>;
}

export function BendRoadArt() {
  return <svg viewBox="0 0 340 300" aria-hidden="true">
    <Tape d="M20 208H112C190 208 130 90 216 90H284" /><Pad x={284} y={90} scale={1.3} />
    <Driver x={70} y={208} scale={2.2} />
    <text x="96" y="116">Curve</text><Arrow x={134} y={136} turn={130} scale={.5} tone="orange" />
    <text x="170" y="270">One curve or more</text>
  </svg>;
}

export function LongerRoadArt() {
  return <svg viewBox="0 0 340 300" aria-hidden="true">
    <text x="82" y="46">First road</text>
    <Tape d="M18 84H138" /><Pad x={142} y={84} scale={.9} /><Driver x={48} y={84} />
    <Stopwatch x={288} y={80} time="10" unit="sec" scale={.8} />
    <text x="82" y="150">Longer road</text>
    <Tape d="M18 218H76C118 218 88 166 130 166S142 218 184 218H214" /><Pad x={218} y={218} scale={.9} /><Driver x={48} y={218} />
    <Stopwatch x={288} y={196} time="15" unit="sec" scale={.8} />
    <text x="170" y="276">At least 1½ times as long</text>
  </svg>;
}

export function FixItArt() {
  return <svg viewBox="0 0 340 300" aria-hidden="true">
    <Tape d="M14 86H138M214 86H286" /><Pad x={296} y={86} />
    <Robot x={134} y={46} width={84} mood="confused" /><Cross x={176} y={132} scale={.7} />
    <Tape d="M14 200H286" /><Tape d="M138 200H214" patch /><Pad x={270} y={200} />
    <Driver x={238} y={200} /><Check x={312} y={200} scale={.75} />
    <text x="176" y="176">Fixed!</text>
    <text x="170" y="268">Lost, fixed, finish</text>
  </svg>;
}

export function DoubleTroubleArt() {
  return <svg viewBox="0 0 340 300" aria-hidden="true">
    {[{ y: 58, robot: 104 }, { y: 134, robot: 188 }, { y: 210, robot: 262 }].map(({ y, robot }, index) => <g key={y}>
      <text x="36" y={y + 6}>Run {index + 1}</text>
      <Tape d={`M72 ${y}H124M152 ${y}H208M236 ${y}H286`} /><Pad x={286} y={y} scale={.85} />
      {index > 0 && <Tape d={`M122 ${y}H154`} patch />}{index > 1 && <Tape d={`M206 ${y}H238`} patch />}
      <Driver x={robot} y={y} scale={1.5} />
      {index < 2 ? <Cross x={robot + 34} y={y} scale={.6} /> : <Check x={320} y={y} scale={.65} />}
    </g>)}
    <text x="170" y="274">Further each time</text>
  </svg>;
}

export function DifferentFixArt() {
  return <svg viewBox="0 0 340 300" aria-hidden="true">
    <Panels y={18} height={100} panels={[
      { title: "Fill the gap", body: <><Tape d="M-62 66H62" /><Tape d="M-20 66H20" patch /></> },
      { title: "Close the gap", body: <><Tape d="M-62 58H-10M0 58H52" /><Arrow x={22} y={80} turn={-90} scale={.4} tone="red" /></> },
    ]} />
    <PatForYes question="A different fix?" y={222} />
  </svg>;
}

export function TooFastArt() {
  return <svg viewBox="0 0 340 300" aria-hidden="true">
    <Circle x={82} y={142} radius={62} left /><Circle x={258} y={142} radius={62} />
    <SpeedPill x={82} y={130} speed="Fast" /><Cross x={82} y={166} scale={.7} />
    <Arrow x={170} y={176} turn={90} scale={.5} tone="ink" />
    <SpeedPill x={258} y={130} speed="Slow" /><Check x={258} y={166} scale={.7} />
    <text x="170" y="268">Off the road, then a lap</text>
  </svg>;
}

export function WorkUpArt() {
  const steps: { speed: Speed; top: number }[] = [{ speed: "Slow", top: 162 }, { speed: "Medium", top: 118 }, { speed: "Fast", top: 74 }];
  return <svg viewBox="0 0 340 300" aria-hidden="true">
    {steps.map(({ speed, top }, index) => <g key={speed} transform={`translate(${66 + index * 104} 0)`}>
      <rect x="-50" y={top} width="100" height={232 - top} rx="10" fill="white" />
      <SpeedPill x={0} y={top + 26} speed={speed} />
      {speed === "Fast" ? <Cross x={0} y={top - 32} /> : <Check x={0} y={top - 32} />}
    </g>)}
    <text x="170" y="272">Go up step by step</text>
  </svg>;
}

export function JustRightArt() {
  return <svg viewBox="0 0 340 300" aria-hidden="true">
    <Panels link="arrow" height={170} panels={[
      { title: "First", body: <><SpeedPill x={0} y={68} speed="Fast" /><Cross x={0} y={124} scale={1.2} /></> },
      { title: "Then", body: <><SpeedPill x={0} y={68} speed="Medium" /><Check x={0} y={124} scale={1.2} /></> },
    ]} />
    <text x="170" y="256">One step slower</text>
  </svg>;
}

/** Small circles with a speed and its result below. */
function SmallCircles({ runs, arrow = false, caption }:
  { runs: { speed: Speed; way?: "clockwise" | "other"; left?: boolean }[]; arrow?: boolean; caption: string }) {
  return <svg viewBox="0 0 340 300" aria-hidden="true">
    {runs.map(({ speed, way, left }, index) => <g key={index} transform={`translate(${index * 170} 0)`}>
      <Circle x={85} y={112} radius={46} way={way} left={left} />
      <SpeedPill x={68} y={206} speed={speed} />
      {left ? <Cross x={128} y={206} scale={.75} /> : <Check x={128} y={206} scale={.75} />}
    </g>)}
    {arrow && <Arrow x={176} y={128} turn={90} scale={.5} tone="ink" />}
    <text x="170" y="268">{caption}</text>
  </svg>;
}

export function TightTurnArt() {
  return <SmallCircles arrow caption="Off the road, then a lap" runs={[{ speed: "Fast", left: true }, { speed: "Slow" }]} />;
}

export function SmallEachWayArt() {
  return <SmallCircles caption="One lap each way" runs={[{ speed: "Slow", way: "clockwise" }, { speed: "Slow", way: "other" }]} />;
}

export function GoodSpeedsArt() {
  const results = (rows: [Speed, boolean][]) => rows.map(([speed, stays], index) => <g key={speed} transform={`translate(0 ${64 + index * 46})`}>
    <SpeedPill x={-22} y={0} speed={speed} />
    {stays ? <Check x={44} y={0} scale={.7} /> : <Cross x={44} y={0} scale={.7} />}
  </g>);
  return <svg viewBox="0 0 340 300" aria-hidden="true">
    <Panels panels={[
      { title: "2 speeds work", body: results([["Fast", false], ["Medium", true], ["Slow", true]]) },
      { title: "Only Slow works", body: results([["Fast", false], ["Medium", false], ["Slow", true]]) },
    ]} />
    <text x="170" y="268">Both ways win</text>
  </svg>;
}

export function RoadTripArt() {
  return <svg viewBox="0 0 340 300" aria-hidden="true">
    <g transform="translate(0 -126)"><FinishFlag x={284} scale={.7} /></g>
    <Tape d="M20 208H92C170 208 124 104 200 104H284" /><Pad x={284} y={104} scale={1.3} />
    <Driver x={62} y={208} scale={2.2} />
    <text x="170" y="270">Your road, your trip</text>
  </svg>;
}

export function TollGateArt() {
  return <svg viewBox="0 0 340 300" aria-hidden="true">
    <g transform="translate(0 -54)"><FinishFlag x={300} scale={.6} /></g>
    <Tape d="M14 176H300" /><Pad x={300} y={176} />
    <path d="M136 84V204" stroke="#27307f" strokeWidth="9" strokeLinecap="round" />
    <rect x="98" y="52" width="76" height="36" rx="8" fill="#ffc929" stroke="#172b40" strokeWidth="3" /><text x="136" y="76">TOLL</text>
    <Driver x={62} y={176} scale={2} /><Hand x={116} y={186} scale={.95} fill={SKIN} />
    <Robot x={176} y={112} width={100} /><Hand x={226} y={94} turn={195} scale={.85} fill={SKIN} nudge />
    <text x="222" y="226">Pat to pay</text>
    <text x="170" y="272">Stop, pay, drive on</text>
  </svg>;
}

export function ThreeCurvesArt() {
  return <svg viewBox="0 0 340 300" aria-hidden="true">
    <Tape d={CURVY} /><Pad x={300} y={172} scale={1.2} /><Driver x={48} y={214} scale={1.9} />
    {[{ x: 122, y: 200 }, { x: 148, y: 52 }, { x: 214, y: 128 }].map(({ x, y }, index) => <g key={x} transform={`translate(${x} ${y})`}>
      <circle r="17" fill="#27307f" /><text y="7" className={styles.sign}>{index + 1}</text>
    </g>)}
    <text x="170" y="270">Count the curves</text>
  </svg>;
}
