"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type PointerEvent } from "react";
import { Gamepad2 } from "lucide-react";

import { joystickSample, type JoystickDirection } from "@/lib/ui/joystickMath";
export type { JoystickDirection } from "@/lib/ui/joystickMath";

type JoystickControllerProps = {
  disabled?: boolean;
  appearance?: "legacy" | "companion";
  onDirectionChange?: (direction: JoystickDirection) => void;
  onRelease?: () => void;
};

const DEAD_ZONE = 0.08;
const DIAGONAL_AXIS_THRESHOLD = 0.2;
const DIAGONAL_CONTRIBUTION_RATIO = 0.35;

function directionLabel({ dx, dy }: JoystickDirection): string {
  if (Math.abs(dx) < DEAD_ZONE && Math.abs(dy) < DEAD_ZONE) {
    return "IDLE";
  }

  const horizontalMagnitude = Math.abs(dx);
  const verticalMagnitude = Math.abs(dy);
  const hasMeaningfulHorizontal =
    horizontalMagnitude >= DIAGONAL_AXIS_THRESHOLD &&
    horizontalMagnitude >= verticalMagnitude * DIAGONAL_CONTRIBUTION_RATIO;
  const hasMeaningfulVertical =
    verticalMagnitude >= DIAGONAL_AXIS_THRESHOLD &&
    verticalMagnitude >= horizontalMagnitude * DIAGONAL_CONTRIBUTION_RATIO;

  if (!hasMeaningfulHorizontal || !hasMeaningfulVertical) {
    if (verticalMagnitude >= horizontalMagnitude) {
      return dy > 0 ? "FWD" : "REV";
    }
    return dx > 0 ? "RIGHT" : "LEFT";
  }

  const labels: string[] = [];
  if (dy > 0) labels.push("FWD");
  if (dy < 0) labels.push("REV");
  if (dx < 0) labels.push("LEFT");
  if (dx > 0) labels.push("RIGHT");

  return labels.join(" + ");
}

export default function JoystickController({
  disabled = false,
  appearance = "legacy",
  onDirectionChange,
  onRelease,
}: JoystickControllerProps) {
  const padRef = useRef<HTMLDivElement>(null);
  const activePointerId = useRef<number | null>(null);
  const callbacks = useRef({ disabled, onDirectionChange, onRelease });
  const [sample, setSample] = useState({ direction: { dx: 0, dy: 0 }, offsetX: 0, offsetY: 0 });
  const [isDragging, setIsDragging] = useState(false);
  // Reset this component's visuals before committing a disabled render. The
  // layout effect below still releases capture and sends Stop immediately.
  if (disabled && isDragging) {
    setIsDragging(false);
    setSample({ direction: { dx: 0, dy: 0 }, offsetX: 0, offsetY: 0 });
  }
  const { direction, offsetX, offsetY } = sample;
  const thumbTransform = `translate(-50%, -50%) translate3d(${offsetX}px, ${offsetY}px, 0)`;
  const rafRef = useRef<number | null>(null);
  const pendingPointRef = useRef<{ x: number; y: number } | null>(null);

  const cancelScheduledUpdate = useCallback(() => {
    if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    rafRef.current = null;
    pendingPointRef.current = null;
  }, []);

  const releaseInteraction = useCallback(() => {
    cancelScheduledUpdate();
    const pointerId = activePointerId.current;
    if (pointerId === null) return false;
    activePointerId.current = null;
    const pad = padRef.current;
    if (pad?.hasPointerCapture(pointerId)) {
      try { pad.releasePointerCapture(pointerId); } catch { /* pointer already ended */ }
    }
    callbacks.current.onRelease?.();
    return true;
  }, [cancelScheduledUpdate]);

  const finishInteraction = useCallback(() => {
    if (releaseInteraction()) {
      setIsDragging(false);
      setSample({ direction: { dx: 0, dy: 0 }, offsetX: 0, offsetY: 0 });
    }
  }, [releaseInteraction]);

  // Scheduled pointer work always uses the latest committed handlers, not a stale render.
  useLayoutEffect(() => {
    callbacks.current = { disabled, onDirectionChange, onRelease };
    if (disabled) releaseInteraction();
  }, [disabled, onDirectionChange, onRelease, releaseInteraction]);

  useEffect(() => {
    const interrupt = () => finishInteraction();
    const visibility = () => { if (document.hidden) interrupt(); };
    window.addEventListener("blur", interrupt);
    window.addEventListener("pagehide", interrupt);
    document.addEventListener("visibilitychange", visibility);
    return () => {
      window.removeEventListener("blur", interrupt);
      window.removeEventListener("pagehide", interrupt);
      document.removeEventListener("visibilitychange", visibility);
      releaseInteraction();
    };
  }, [finishInteraction, releaseInteraction]);

  const applyPoint = (clientX: number, clientY: number) => {
    const pad = padRef.current;
    if (!pad || callbacks.current.disabled || activePointerId.current === null) return;
    const next = joystickSample(pad.getBoundingClientRect(), clientX, clientY);
    if (!next) { finishInteraction(); return; }
    setSample(next);
    callbacks.current.onDirectionChange?.(next.direction);
  };

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (disabled || event.button !== 0 || activePointerId.current !== null) return;
    event.preventDefault();
    try { event.currentTarget.setPointerCapture(event.pointerId); } catch { return; }
    activePointerId.current = event.pointerId;
    setIsDragging(true);
    applyPoint(event.clientX, event.clientY);
  };
  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (disabled || activePointerId.current !== event.pointerId) return;
    event.preventDefault();
    pendingPointRef.current = { x: event.clientX, y: event.clientY };
    if (rafRef.current !== null) return;
    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = null;
      const point = pendingPointRef.current;
      pendingPointRef.current = null;
      if (point) applyPoint(point.x, point.y);
    });
  };
  const handlePointerEnd = (event: PointerEvent<HTMLDivElement>) => {
    if (activePointerId.current !== event.pointerId) return;
    event.preventDefault();
    finishInteraction();
  };

  if (appearance === "companion") {
    return <div className="elxie-joystick" data-disabled={disabled || undefined}>
      <div className="elxie-joystick-pad" ref={padRef} role="slider" aria-label="Robot movement joystick" aria-valuemin={0} aria-valuemax={1} aria-valuenow={Math.max(Math.abs(direction.dx), Math.abs(direction.dy))} aria-valuetext={directionLabel(direction)} aria-disabled={disabled}
        onPointerDown={handlePointerDown} onPointerMove={handlePointerMove} onPointerUp={handlePointerEnd} onPointerCancel={handlePointerEnd} onLostPointerCapture={handlePointerEnd}>
        <div className="elxie-joystick-ring" aria-hidden="true" />
        <span className="elxie-joystick-arrow" data-direction="up" aria-hidden="true">↑</span>
        <span className="elxie-joystick-arrow" data-direction="right" aria-hidden="true">→</span>
        <span className="elxie-joystick-arrow" data-direction="down" aria-hidden="true">↓</span>
        <span className="elxie-joystick-arrow" data-direction="left" aria-hidden="true">←</span>
        <div className="elxie-joystick-thumb" data-dragging={isDragging || undefined} aria-hidden="true" style={{ transform: thumbTransform }}><Gamepad2 size={26} /></div>
      </div>
      <p className="elxie-caption elxie-joystick-label">{disabled ? "Robot disconnected" : directionLabel(direction) === "IDLE" ? "Ready to steer" : directionLabel(direction)}</p>
    </div>;
  }

  return (
    <section
      aria-label="Joystick navigation control"
      className={`flex h-full min-h-0 flex-col overflow-hidden rounded-2xl border border-border bg-surface ${disabled ? "opacity-40" : ""
        }`}
    >
      <div className="flex items-center gap-2 px-4 pt-3">
        <Gamepad2 size={14} className="text-primary" aria-hidden="true" />
        <p className="text-[10px] font-extrabold tracking-[0.2em] text-primary">
          JOYSTICK
        </p>
        <span className="ml-auto text-[10px] font-semibold tracking-[0.05em] text-white/40">
          {directionLabel(direction)}
        </span>
      </div>

      <div className="flex min-h-0 flex-1 items-center justify-center px-5 pb-4 pt-2">
        <div
          ref={padRef}
          role="slider"
          aria-label="Robot movement joystick"
          aria-valuemin={-1}
          aria-valuemax={1}
          aria-valuenow={Math.max(Math.abs(direction.dx), Math.abs(direction.dy))}
          aria-valuetext={directionLabel(direction)}
          aria-disabled={disabled}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerEnd}
          onPointerCancel={handlePointerEnd}
          onLostPointerCapture={handlePointerEnd}
          className={`relative aspect-square h-full max-w-full select-none rounded-full border-[1.5px] border-border bg-surface touch-none ${disabled ? "cursor-not-allowed" : "cursor-grab active:cursor-grabbing"
            }`}
        >
          <div className="absolute left-1/2 top-[22.5%] h-[55%] w-px -translate-x-1/2 bg-border/60" />
          <div className="absolute left-[22.5%] top-1/2 h-px w-[55%] -translate-y-1/2 bg-border/60" />
          <div className="absolute left-[22.5%] top-[22.5%] h-[55%] w-[55%] rounded-full border border-primary/12" />

          {Array.from({ length: 8 }, (_, index) => {
            const angle = (index * Math.PI) / 4;
            const x = 50 + Math.cos(angle) * 32;
            const y = 50 + Math.sin(angle) * 32;

            return (
              <span
                key={index}
                aria-hidden="true"
                className="absolute h-[7px] w-[1.5px] rounded-full bg-primary/35"
                style={{
                  left: `${x}%`,
                  top: `${y}%`,
                  transform: `translate(-50%, -50%) rotate(${index * 45 + 90
                    }deg)`,
                }}
              />
            );
          })}

          <Chevron className="left-1/2 top-[14%]" rotation={0} />
          <Chevron className="left-1/2 top-[86%]" rotation={180} />
          <Chevron className="left-[14%] top-1/2" rotation={-90} />
          <Chevron className="left-[86%] top-1/2" rotation={90} />

          <div
            aria-hidden="true"
            className={`absolute left-1/2 top-1/2 flex h-7 w-7 items-center justify-center rounded-full border-2 ${isDragging
              ? "border-primary bg-primary shadow-[0_0_22px_rgba(124,92,255,0.5)]"
              : "border-primary/55 bg-surface-light"
              } ${isDragging
                ? "transition-none"
                : "transition-transform duration-[180ms] ease-[cubic-bezier(0.215,0.61,0.355,1)]"
              }`}
            style={{ transform: thumbTransform }}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${isDragging ? "bg-white" : "bg-primary/80"
                }`}
            />
          </div>
        </div>
      </div>
    </section>
  );
}

function Chevron({
  className,
  rotation,
}: {
  className: string;
  rotation: number;
}) {
  return (
    <span
      aria-hidden="true"
      className={`absolute h-0 w-0 border-x-[5px] border-b-[7px] border-x-transparent border-b-primary/25 ${className}`}
      style={{
        transform: `translate(-50%, -50%) rotate(${rotation}deg)`,
      }}
    />
  );
}
