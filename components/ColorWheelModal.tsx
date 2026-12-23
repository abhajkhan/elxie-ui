"use client";

import { useEffect, useRef, useState } from "react";
import { Modal } from "@/components/ui/Modal";

/* ─── Preset light colors ─────────────────────────── */
export const PRESET_COLORS = [
  { label: "Red",    hex: "#ff0000", r: 255, g: 0,   b: 0   },
  { label: "Green",  hex: "#00ff00", r: 0,   g: 255, b: 0   },
  { label: "Blue",   hex: "#0000ff", r: 0,   g: 0,   b: 255 },
  { label: "Yellow", hex: "#ffff00", r: 255, g: 255, b: 0   },
  { label: "Purple", hex: "#a020f0", r: 160, g: 32,  b: 240 },
  { label: "White",  hex: "#ffffff", r: 255, g: 255, b: 255 },
  { label: "Off",    hex: "#000000", r: 0,   g: 0,   b: 0   },
];

/* ─── Canvas Color Wheel Modal ────────────────────── */
export default function ColorWheelModal({
  onClose,
  sendRgb,
}: {
  onClose: () => void;
  sendRgb: (r: number, g: number, b: number) => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [pickedColor, setPickedColor] = useState<{ r: number; g: number; b: number } | null>(null);
  const [indicator, setIndicator] = useState<{ x: number; y: number } | null>(null);
  const dragging = useRef<number | null>(null);
  const SIZE = 220;
  const RADIUS = SIZE / 2;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    for (let angle = 0; angle < 360; angle++) {
      const startAngle = ((angle - 1) * Math.PI) / 180;
      const endAngle   = ((angle + 1) * Math.PI) / 180;
      const gradient = ctx.createRadialGradient(RADIUS, RADIUS, 0, RADIUS, RADIUS, RADIUS);
      gradient.addColorStop(0,   "white");
      gradient.addColorStop(0.5, `hsl(${angle}, 100%, 50%)`);
      gradient.addColorStop(1,   "black");
      ctx.beginPath();
      ctx.moveTo(RADIUS, RADIUS);
      ctx.arc(RADIUS, RADIUS, RADIUS, startAngle, endAngle);
      ctx.closePath();
      ctx.fillStyle = gradient;
      ctx.fill();
    }
  }, [RADIUS]);

  const sampleColor = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const clientX = e.clientX;
    const clientY = e.clientY;
    const x = (clientX - rect.left) * (SIZE / rect.width);
    const y = (clientY - rect.top)  * (SIZE / rect.height);
    const dx = x - RADIUS, dy = y - RADIUS;
    if (Math.sqrt(dx * dx + dy * dy) > RADIUS) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const pixel = ctx.getImageData(Math.max(0, Math.min(SIZE - 1, Math.round(x))), Math.max(0, Math.min(SIZE - 1, Math.round(y))), 1, 1).data;
    const r = pixel[0]!, g = pixel[1]!, b = pixel[2]!;
    setPickedColor({ r, g, b });
    setIndicator({ x: x / SIZE * 100, y: y / SIZE * 100 });
    sendRgb(r, g, b);
  };

  const toHex = (c: { r: number; g: number; b: number }) =>
    `#${[c.r, c.g, c.b].map((v) => v.toString(16).padStart(2, "0")).join("")}`;

  return <Modal title="Robot lights" onClose={onClose}>
    <p className="elxie-caption">Touch the wheel or pick a preset colour.</p>
    <div className="elxie-color-wheel">
      <canvas ref={canvasRef} width={SIZE} height={SIZE} aria-label="Colour wheel. Preset colour buttons are available below."
        onPointerDown={e => { if (dragging.current !== null || e.button !== 0) return; dragging.current = e.pointerId; e.currentTarget.setPointerCapture(e.pointerId); sampleColor(e); }}
        onPointerMove={e => { if (dragging.current === e.pointerId) sampleColor(e); }}
        onPointerUp={e => { if (dragging.current === e.pointerId) dragging.current = null; }}
        onPointerCancel={e => { if (dragging.current === e.pointerId) dragging.current = null; }}
        onLostPointerCapture={e => { if (dragging.current === e.pointerId) dragging.current = null; }} />
      {indicator && <span className="elxie-color-indicator" style={{ left: indicator.x + "%", top: indicator.y + "%", background: pickedColor ? toHex(pickedColor) : "transparent" }} aria-hidden="true" />}
    </div>
    <div className="elxie-row"><span className="elxie-led-swatch" style={{ background: pickedColor ? toHex(pickedColor) : "var(--elxie-soft)" }} aria-hidden="true" /><p className="elxie-caption">{pickedColor ? toHex(pickedColor).toUpperCase() : "No colour selected"}</p></div>
    <h3>Presets</h3>
    <div className="elxie-color-presets">
      {PRESET_COLORS.map(({ label, hex, r, g, b }) => <button key={label} type="button" onClick={() => { sendRgb(r, g, b); onClose(); }}><span style={{ background: hex }} aria-hidden="true" />{label}</button>)}
    </div>
  </Modal>;
}
