import { ArrowUp, CakeSlice, CornerUpLeft, Flag, Hand, HelpCircle, RotateCw, Star } from "lucide-react";
import type { Mission } from "@/data/adventures";

// The prototype's four illustration styles share one 340 × 180 canvas.
export function Scene({ mission }: { mission: Mission }) {
  const { id, type } = mission;
  const road = "M120 150c40-10 50-60 90-70s60 0 90-40";
  const round = type === "speed" || id === "4.2";
  return <svg viewBox="0 0 340 180" width="100%" aria-hidden="true" style={{ background: "var(--tint)" }}>
    {type === "drive" ? <>
      <path d="M0 120H340V180H0Z" fill="#EADFC9" />
      <path d="M36 150q60-40 120 0t140-10" stroke="white" strokeWidth="6" strokeDasharray="2 14" strokeLinecap="round" fill="none" />
      {id === "1.1" && <Flag x={229} y={58} size={65} fill="#E88F79" strokeWidth={1.3} />}
      {id === "1.2" && <g transform="translate(230 25)">
        <rect width="56" height="100" rx="14" fill="#172B40" />
        <circle cx="28" cy="28" r="16" fill="#4D9C91" /><ArrowUp x={16} y={16} color="white" />
        <circle cx="28" cy="72" r="16" fill="#E88F79" /><Hand x={18} y={62} size={20} color="white" />
      </g>}
      {id === "1.3" && <g transform="translate(203 48)">
        <path d="M0 24L58 0l58 24v68H0Z" fill="#C9A77C" /><rect x="20" y="32" width="76" height="60" fill="#5B4A36" />
      </g>}
      {id === "1.4" && <>
        <ellipse cx="268" cy="137" rx="48" ry="22" fill="white" stroke="#E88F79" strokeWidth="5" />
        <ellipse cx="268" cy="137" rx="24" ry="11" fill="#E88F79" />
        <path d="M78 24h42l-6 44H84Z" fill="white" stroke="#C99434" strokeWidth="3" />
      </>}
      <image href="/brand/elxie-happy.svg" x="32" y="43" width="136" height="102" />
    </> : type === "cards" ? <>
      <g transform="translate(160 15)">
        {Array.from({ length: 6 }, (_, i) => <path key={i} d={`M${30*i} 0v150M0 ${30*i}h150`} stroke="#E6B9AA" strokeWidth="2" />)}
        {id === "2.3" && <CakeSlice x={3} y={33} fill="white" />}
        {id === "2.4" && <HelpCircle x={93} y={33} fill="#5B86C4" color="white" />}
        {id === "2.5" && <Star x={63} y={63} fill="#E8B65E" color="#946213" />}
        {id === "2.6" && <><Flag x={33} y={63} fill="#4D9C91" /><path d="M3 114l5-16 11-3 9 19Z" fill="#8C8577" /></>}
      </g>
      {[ArrowUp, CornerUpLeft, RotateCw].map((Icon, i) => <g key={i} transform={`translate(${18 + i*40} ${30 + i%2*9}) rotate(${i*7-7})`}>
        <rect width="34" height="44" rx="6" fill="white" stroke="#E6B9AA" strokeWidth="2" /><Icon x={5} y={10} />
      </g>)}
      <image href="/brand/elxie-happy.svg" x="27" y="83" width="100" height="75" />
    </> : type === "sense" || type === "rule" ? <>
      <rect y="130" width="340" height="50" fill="#EBDDBB" />
      <image href="/brand/elxie-happy.svg" x="26" y="45" width="124" height="93" />
      <path d="M160 88a14 14 0 0 1 0 24M174 76a30 30 0 0 1 0 48M188 64a46 46 0 0 1 0 72" fill="none" stroke="#C99434" strokeWidth="4" strokeLinecap="round" />
      {id === "3.5" ? <g transform="translate(239 86)">
        <rect width="62" height="44" rx="8" fill="#C99434" /><path d="M0 16h62" stroke="#8A6516" strokeWidth="3" /><circle cx="31" cy="21" r="5" fill="#FBEBCB" />
      </g> : <Hand x={230} y={56} size={72} fill="#FFE8D6" strokeWidth={1.4} />}
      {type === "rule" && <g><rect x="208" y="15" width="112" height="30" rx="10" fill="white" /><text x="264" y="35" textAnchor="middle" fontWeight="800" fontSize="13" fill="#172B40">IF → THEN</text></g>}
    </> : <>
      <g fill="none" stroke="#172B40" strokeWidth="9" strokeLinecap="round">
        {round ? <circle cx="227" cy="92" r={id === "4.6" ? 40 : 62} /> :
          <path d={road} strokeDasharray={id === "4.4" ? "120 26 400" : undefined} />}
      </g>
      {id === "4.4" && <circle cx="237" cy="66" r="19" fill="none" stroke="#E88F79" strokeWidth="3" strokeDasharray="4 4" />}
      {type === "speed" && [1,2,3].map(i => <rect key={i} x={i*25} y={77-i*16} width="18" height={i*16} rx="4" fill="#5B86C4" />)}
      {!round && <Flag x={276} y={8} size={39} fill="#4D9C91" />}
      <image href="/brand/elxie-happy.svg" x="18" y="80" width="104" height="78" />
    </>}
  </svg>;
}
