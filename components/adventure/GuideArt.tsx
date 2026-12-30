import styles from "./GuideMission.module.css";

// The Star Guide's Adventure 1 pictures, on one shared 340 × 300 canvas.
type Tone = "red" | "blue" | "green" | "orange" | "sky" | "teal" | "ink";
type Spot = { x: number; y: number; scale?: number };

const ARROW = "M0 -32 28 -2H12V32H-12V-2H-28Z";
export const STAR = "M0 -20 6 -7 20 -5.5 9.5 4 12.5 18 0 11 -12.5 18 -9.5 4 -20 -5.5 -6 -7Z";
const OCTAGON = "M-21 -51H21L51 -21V21L21 51H-21L-51 21V-21Z";
const DIRECTIONS = [
  { label: "Forward", x: 170, y: 68, turn: 0, labelX: 170, labelY: 26 },
  { label: "Backward", x: 170, y: 232, turn: 180, labelX: 170, labelY: 285 },
  { label: "Left", x: 62, y: 146, turn: -90, labelX: 62, labelY: 194 },
  { label: "Right", x: 278, y: 146, turn: 90, labelX: 278, labelY: 194 },
];
const RUNS = [
  { title: "First win", move: "Forward first", x: 88, knob: -16, turn: 0, tone: "blue" },
  { title: "Next run", move: "Backward first", x: 252, knob: 16, turn: 180, tone: "red" },
] as const;
const IN_AND_OUT = [
  { label: "In", y: 86, turn: 90, tone: "green" },
  { label: "Out", y: 130, turn: -90, tone: "orange" },
  { label: "In", y: 174, turn: 90, tone: "green" },
] as const;
const HAPPY_LIGHTS = ["#dc3340", "#f58a24", "#ffc929", "#2aa84a", "#1ea7c6", "#2f7de1", "#8250cf"];
const SLOWING = [
  { x: 36, scale: .95, opacity: 1 },
  { x: 88, scale: .72, opacity: .75 },
  { x: 129, scale: .52, opacity: .5 },
  { x: 160, scale: .34, opacity: .35 },
];

/** Points up until turned. With a delay it nudges the way it points. */
export function Arrow({ x, y, turn = 0, scale = 1, tone = "red", delay, opacity }:
  Spot & { turn?: number; tone?: Tone; delay?: number; opacity?: number }) {
  return <g transform={`translate(${x} ${y}) rotate(${turn}) scale(${scale})`} opacity={opacity}>
    <path d={ARROW} className={delay === undefined ? styles[tone] : `${styles[tone]} ${styles.nudge}`}
      style={delay === undefined ? undefined : { animationDelay: `${delay}s` }} />
  </g>;
}

export function Robot({ x, y, width, mood = "happy" }:
  { x: number; y: number; width: number; mood?: "happy" | "confused" | "excited" }) {
  return <image href={`/brand/elxie-${mood}.svg`} x={x} y={y} width={width} height={width * .75} />;
}

function Joystick({ x, y, knob = 0, scale = 1 }: Spot & { knob?: number }) {
  return <g transform={`translate(${x} ${y}) scale(${scale})`}>
    <circle r="38" fill="#172b40" /><circle r="30" fill="#34475e" />
    <circle cy={knob} r="17" className={styles.red} stroke="white" strokeWidth="2.5" />
  </g>;
}

export function Stars({ spots }: { spots: Spot[] }) {
  return <g fill="#ffc929" stroke="#d98a00" strokeWidth="2.5" strokeLinejoin="round">
    {spots.map(({ x, y, scale = 1 }) => <path key={x} d={STAR} transform={`translate(${x} ${y}) scale(${scale})`} />)}
  </g>;
}

export function Check({ x, y, scale = 1 }: Spot) {
  return <g transform={`translate(${x} ${y}) scale(${scale})`}>
    <circle r="24" className={styles.green} stroke="white" strokeWidth="3" />
    <path d="M-10 1 -3 8 11 -7" fill="none" stroke="white" strokeWidth="5.5" strokeLinecap="round" strokeLinejoin="round" />
  </g>;
}

function GoSign({ x, y, scale = 1 }: Spot) {
  return <g transform={`translate(${x} ${y}) scale(${scale})`}>
    <circle r="55" className={styles.green} stroke="white" strokeWidth="6" />
    <path d={ARROW} fill="white" transform="translate(0 -12) scale(.85)" />
    <text y="38" className={styles.sign}>GO</text>
  </g>;
}

function StopSign({ x, y, scale = 1 }: Spot) {
  return <g transform={`translate(${x} ${y}) scale(${scale})`}>
    <path d={OCTAGON} className={styles.red} stroke="white" strokeWidth="6" strokeLinejoin="round" />
    <path d="M-10 -8V-28M-2.5 -8V-34M5 -8V-33M12.5 -8V-26M-11 7-20 -5" fill="none" stroke="white" strokeWidth="6.5" strokeLinecap="round" />
    <path d="M-13.25 -12H15.75V2Q15.75 15 3 15H0Q-8 15 -13.25 7Z" fill="white" />
    <text y="37" className={styles.sign}>STOP</text>
  </g>;
}

/** An open garage on the floor line at y 226, with its back wall on the right. */
function Garage({ x, width }: { x: number; width: number }) {
  const back = x + width - 14;
  return <g>
    <rect x={x + 8} y="76" width={width - 8} height="150" fill="#eac898" />
    <path d={`M${x + 8} 108H${back}M${x + 8} 134H${back}`} stroke="#d6ab74" strokeWidth="2" />
    <rect x={back} y="76" width="14" height="150" fill="#a8622c" />
    <rect x={x} y="62" width={width + 4} height="17" rx="4" fill="#a8622c" />
    <path d="M10 228H330" stroke="#c4b8a6" strokeWidth="6" strokeLinecap="round" />
  </g>;
}

function Road() {
  return <g>
    <rect x="6" y="214" width="328" height="34" fill="#4b5768" />
    <path d="M16 231H330" stroke="white" strokeWidth="3" strokeDasharray="18 13" />
  </g>;
}

/** ELXIE on the road with a paper cup on its back. */
function DeliveryRobot({ x }: { x: number }) {
  return <g>
    <g transform={`translate(${x} 128)`}>
      <path d="M-15 0H15L11 38H-11Z" fill="white" />
      <path d="M-15 0H15L14 10H-14ZM-13 20H13L12 30H-12Z" className={styles.blue} />
      <path d="M-15 0H15L11 38H-11Z" fill="none" stroke="#2f7de1" strokeWidth="2" strokeLinejoin="round" />
    </g>
    <Robot x={x - 52} y={142} width={104} />
  </g>;
}

export function FinishFlag({ x, scale = 1 }: { x: number; scale?: number }) {
  return <g transform={`translate(${x} 214) scale(${scale})`}>
    <path d="M2 -112H56V-70H2Z" fill="white" stroke="#172b40" strokeWidth="2" />
    <path d="M2 -112h13.5v14H2zM29 -112h13.5v14H29zM15.5 -98H29v14H15.5zM42.5 -98H56v14H42.5zM2 -84h13.5v14H2zM29 -84h13.5v14H29z" fill="#172b40" />
    <path d="M0 0V-114" stroke="#172b40" strokeWidth="5" strokeLinecap="round" />
  </g>;
}

export function DriveEveryWayArt() {
  return <svg viewBox="0 0 340 300" aria-hidden="true">
    {DIRECTIONS.map(({ label, x, y, turn, labelX, labelY }, index) => <g key={label}>
      <Arrow x={x} y={y} turn={turn} delay={index} />
      <text x={labelX} y={labelY}>{label}</text>
    </g>)}
    <Robot x={110} y={102} width={120} />
    <Joystick x={290} y={240} scale={.68} />
    <text x="290" y="285">then stop</text>
  </svg>;
}

export function DifferentMoveArt() {
  return <svg viewBox="0 0 340 300" aria-hidden="true">
    {RUNS.map(({ title, move, x, knob, turn, tone }) => <g key={title}>
      <rect x={x - 76} y="22" width="152" height="256" rx="18" fill="white" />
      <text x={x} y="54">{title}</text>
      <Joystick x={x} y={112} knob={knob} />
      <Arrow x={x} y={198} turn={turn} tone={tone} />
      <text x={x} y="260">{move}</text>
    </g>)}
  </svg>;
}

export function PlayfulSpinArt() {
  return <svg viewBox="0 0 340 300" aria-hidden="true">
    <Stars spots={[{ x: 52, y: 78, scale: .8 }, { x: 240, y: 38, scale: .6 }, { x: 286, y: 74 }]} />
    <ellipse cx="170" cy="190" rx="122" ry="38" fill="#fff8f6" />
    <Robot x={95} y={82} width={150} />
    <path d="M58 176C22 208 88 234 170 234S310 212 288 182" fill="none" stroke="#dc3340" strokeWidth="13" strokeLinecap="round" />
    <path d="M280 146 303 184 264 186Z" className={styles.red} />
    <text x="170" y="278">All the way around!</text>
  </svg>;
}

export function CleanRoundsArt() {
  return <svg viewBox="0 0 340 300" aria-hidden="true">
    <GoSign x={96} y={86} /><StopSign x={244} y={86} />
    <text x="96" y="172">Move</text><text x="244" y="172">Let go</text>
    {[50, 110, 170, 230, 290].map(x => <Check key={x} x={x} y={218} />)}
    <text x="170" y="277">5 clean rounds</text>
  </svg>;
}

export function ReverseOnGoArt() {
  return <svg viewBox="0 0 340 300" aria-hidden="true">
    <GoSign x={62} y={92} scale={.82} /><StopSign x={278} y={92} scale={.82} />
    <text x="170" y="42" className={styles.orangeText}>Backward!</text>
    <Arrow x={170} y={94} turn={180} tone="orange" delay={0} />
    <Robot x={105} y={144} width={130} />
    <text x="170" y="274">Reverse on GO, then stop in time</text>
  </svg>;
}

export function CleanStreakArt() {
  return <svg viewBox="0 0 340 300" aria-hidden="true">
    <text x="170" y="44">No misses in between</text>
    {[1, 2, 3].map(round => <g key={round} transform={`translate(${round * 106 - 42} 68)`}>
      <rect x="-46" width="92" height="124" rx="14" fill="white" stroke="#1f9444" strokeWidth="4" />
      <text y="36">Round {round}</text>
      <Check x={0} y={82} />
    </g>)}
    <path d="M108 130h18M214 130h18" stroke="#1f9444" strokeWidth="13" strokeLinecap="round" />
    <Stars spots={[{ x: 116, y: 231, scale: .75 }, { x: 170, y: 226 }, { x: 224, y: 231, scale: .75 }]} />
    <text x="170" y="277">3 in a row</text>
  </svg>;
}

export function PerfectParkArt() {
  return <svg viewBox="0 0 340 300" aria-hidden="true">
    <Garage x={124} width={194} />
    <path d="M62 78V92M50 77H74" stroke="#172b40" strokeWidth="7" strokeLinecap="round" />
    <circle cx="62" cy="132" r="38" fill="white" stroke="#172b40" strokeWidth="6" />
    <text x="62" y="145" className={styles.count}>3</text>
    <text x="62" y="198">seconds</text>
    <Robot x={136} y={157} width={98} />
    <rect x="222" y="98" width="78" height="26" rx="13" className={styles.red} />
    <text x="261" y="116" className={styles.pill}>5–10 cm</text>
    <path d="M234 134V154M301 134V154M234 144H301" stroke="#dc3340" strokeWidth="4" strokeLinecap="round" />
    <text x="170" y="270">Stop close, no bump, hold still</text>
  </svg>;
}

export function CreepInArt() {
  return <svg viewBox="0 0 340 300" aria-hidden="true">
    <text x="170" y="40">push · let go · push · let go · push</text>
    <Garage x={74} width={244} />
    <Robot x={82} y={157} width={98} />
    {[1, 2, 3].map(push => <g key={push}>
      <circle cx={164 + push * 36} cy="128" r="14" fill="white" stroke="#172b40" strokeWidth="2.5" />
      <text x={164 + push * 36} y="134">{push}</text>
      <Arrow x={164 + push * 36} y={172} turn={90} scale={.5} delay={push} />
    </g>)}
    <text x="170" y="270">3 little pushes</text>
  </svg>;
}

export function ParkTwiceArt() {
  return <svg viewBox="0 0 340 300" aria-hidden="true">
    <text x="170" y="40">In, out, and in again</text>
    <Garage x={204} width={114} />
    <Robot x={10} y={160} width={94} />
    {IN_AND_OUT.map(({ label, y, turn, tone }, index) => <g key={y}>
      <text x="124" y={y + 6}>{label}</text>
      <Arrow x={170} y={y} turn={turn} scale={.68} tone={tone} delay={index} />
    </g>)}
    <Check x={235} y={150} scale={.8} /><Check x={280} y={150} scale={.8} />
    <text x="170" y="270">2 clean parks, 1 attempt</text>
  </svg>;
}

export function MakeDeliveryArt() {
  return <svg viewBox="0 0 340 300" aria-hidden="true">
    <text x="170" y="50">Go the distance, then stop</text>
    <Road /><FinishFlag x={272} /><DeliveryRobot x={82} />
    <path d="M152 170H226" stroke="#0a6ebd" strokeWidth="8" strokeLinecap="round" strokeDasharray="3 15" />
    <path d="M234 155 260 170 234 185Z" className={styles.sky} />
    <text x="170" y="280">Delivered!</text>
  </svg>;
}

export function HappyLightsArt() {
  return <svg viewBox="0 0 340 300" aria-hidden="true">
    <Road /><FinishFlag x={290} scale={.68} /><DeliveryRobot x={170} />
    {HAPPY_LIGHTS.map((color, index) => <path key={color} d="M0 -84V-112" stroke={color} strokeWidth="11" strokeLinecap="round"
      className={styles.twinkle} style={{ animationDelay: `${index * .2}s` }} transform={`translate(170 172) rotate(${index * 26 - 78})`} />)}
    <StopSign x={44} y={62} scale={.68} />
    <text x="170" y="280">Happy lights? Stop, then carry on</text>
  </svg>;
}

export function GentleStopArt() {
  return <svg viewBox="0 0 340 300" aria-hidden="true">
    <text x="170" y="50">Ease off the joystick</text>
    <Road /><FinishFlag x={284} scale={.85} /><DeliveryRobot x={226} />
    <text x="36" y="122">fast</text><text x="145" y="122">slow</text>
    {SLOWING.map(({ x, scale, opacity }) => <Arrow key={x} x={x} y={168} turn={90} scale={scale} tone="sky" opacity={opacity} />)}
    <text x="170" y="280">Softly, softly… stop</text>
  </svg>;
}
