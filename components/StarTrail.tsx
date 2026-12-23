"use client";

import { useEffect, useRef } from "react";

// Brighter versions of the Home sky colours, so stars show on light pages.
const colours = ["#ffc61a", "#ff6f98", "#3fb6e6", "#2fcaa2", "#9a84ff"];
const spacing = 14; // pixels the mouse moves between stars
const limit = 24; // most stars on screen at once

// Leaves a short trail of fading stars behind the mouse. CSS cannot follow the
// pointer, so this only places the stars; star-cursor.css draws and fades them.
// Off for touch, pens and reduced motion.
export default function StarTrail() {
  const layer = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const fine = matchMedia("(pointer: fine)");
    const still = matchMedia("(prefers-reduced-motion: reduce)");
    let last: { x: number; y: number } | undefined;
    let count = 0;
    const move = (event: PointerEvent) => {
      const root = layer.current;
      if (!root || event.pointerType !== "mouse" || !fine.matches || still.matches) return;
      const { clientX: x, clientY: y } = event;
      if (last && Math.hypot(x - last.x, y - last.y) < spacing) return;
      last = { x, y };
      if (root.childElementCount >= limit) root.firstElementChild?.remove();
      const star = document.createElement("span");
      star.style.setProperty("--x", `${x}px`);
      star.style.setProperty("--y", `${y}px`);
      star.style.setProperty("--size", `${16 + Math.random() * 8}px`);
      star.style.setProperty("--spin", `${Math.random() > .5 ? "" : "-"}${90 + Math.random() * 90}deg`);
      star.style.setProperty("--colour", colours[count++ % colours.length]);
      star.addEventListener("animationend", () => star.remove(), { once: true });
      root.append(star);
    };
    addEventListener("pointermove", move, { passive: true });
    return () => removeEventListener("pointermove", move);
  }, []);
  return <div ref={layer} className="elxie-star-trail" aria-hidden="true" />;
}
