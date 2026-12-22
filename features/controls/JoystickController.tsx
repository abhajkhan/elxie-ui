"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type PointerEvent } from "react";
import { Gamepad2 } from "lucide-react";

import { joystickSample, type JoystickDirection } from "@/lib/ui/joystickMath";
export type { JoystickDirection } from "@/lib/ui/joystickMath";

type JoystickControllerProps = {
  disabled?: boolean;
  appearance?: "companion";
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
