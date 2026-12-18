import { useId } from "react";
import styles from "./RideControls.module.css";

export function BatEar({ detected }: { detected: boolean }) {
  const id = useId();
  const light = detected ? "#fff9a9" : "#62e6ff";
  return (
    <svg className={styles.ear} viewBox="0 0 80 90" aria-hidden="true">
      <defs>
        <linearGradient id={id + "-shell"} x2=".35" y2="1">
          <stop stopColor="#fff" />
          <stop offset=".6" stopColor={detected ? "#fff4aa" : "#eaf5ff"} />
          <stop offset="1" stopColor={detected ? "#ffbe38" : "#91a6dc"} />
        </linearGradient>
        <linearGradient id={id + "-trim"} x2=".2" y2="1">
          <stop stopColor="#ffbc55" />
          <stop offset=".5" stopColor="#ff831c" />
          <stop offset="1" stopColor="#db4810" />
        </linearGradient>
        <radialGradient id={id + "-lens"} cx=".4" cy=".35" r=".7">
          <stop stopColor="white" />
          <stop offset=".45" stopColor={light} />
          <stop offset="1" stopColor={detected ? "#ff9900" : "#2460cc"} />
        </radialGradient>
      </defs>
      <g className={styles.waves} fill="none" stroke={detected ? "#ffac16" : "#5795df"}
        strokeWidth="5" strokeLinecap="round" transform="translate(12 12) rotate(-37) scale(1.4)">
        <path d="M-9 -15.6 A18 18 0 0 1 9 -15.6" />
        <path d="M-16 -25.4 A30 30 0 0 1 16 -25.4" />
        <path d="M-23 -35.1 A42 42 0 0 1 23 -35.1" />
      </g>
      <g strokeLinejoin="round" strokeLinecap="round">
        <path d="M24 87 8 64 4 13Q4 3 14 4L23 6 55 27 77 60Z"
          fill={`url(#${id}-shell)`} stroke={detected ? "#ff9e12" : "#273566"} strokeWidth="4" />
        <path d="M10 63 6 13Q6 5 14 6L22 8 39 19 30 24 19 18 22 57 32 73 24 83Z"
          fill={`url(#${id}-trim)`} />
        <path d="M11 32 10 14Q10 9 16 11L24 15" fill="none" stroke="#fff3cf" strokeWidth="3" />
        <path d="M26 57 24 34 34 28 49 37 65 60 37 75Z"
          fill="#131f43" stroke="#6177a5" strokeWidth="2.5" />
        <circle cx="41" cy="48" r="12" fill="#080f24" stroke={light} strokeWidth="2.5" />
        <circle cx="41" cy="48" r="8" fill={`url(#${id}-lens)`} />
        <circle cx="38" cy="45" r="2" fill="white" />
        <path d="M39 66 44 63.5M49 61 54 58.5" stroke={light} strokeWidth="3" />
        <path d="M12 44 16 42M12.5 50 16.5 48M13 56 17 54" stroke="#8d340b" strokeWidth="2.5" />
      </g>
    </svg>
  );
}
