"use client";

import { useEffect, useRef, useState } from "react";
import { mockRideAt, type MockRide } from "@/lib/ui/developerControls";

const TICK_MS = 150;

/**
 * Development preview: plays pretend readings and steering while `enabled`.
 * `onDrive` receives the pretend joystick position for ELXIE's stage.
 */
export function useMockRide(enabled: boolean, onDrive: (dx: number, dy: number) => void) {
  const [mock, setMock] = useState<MockRide | null>(null);
  const drive = useRef(onDrive);
  useEffect(() => { drive.current = onDrive; });
  useEffect(() => {
    if (!enabled) return;
    const start = performance.now();
    const tick = () => {
      const next = mockRideAt(performance.now() - start);
      setMock(next);
      drive.current(next.dx, next.dy);
    };
    const id = window.setInterval(tick, TICK_MS);
    return () => { window.clearInterval(id); drive.current(0, 0); };
  }, [enabled]);
  return enabled ? mock : null;
}
