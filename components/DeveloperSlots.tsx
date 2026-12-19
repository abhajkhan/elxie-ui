"use client";

import { createContext, useContext, useEffect, type ReactNode, type Dispatch } from "react";

export const Controls = createContext<{
  launcher: ReactNode;
  trail: readonly number[];
  setVisited: Dispatch<boolean>;
  rideWithoutRobot: boolean;
  rideUnlocked: boolean;
  rideMock: boolean;
} | null>(null);

export function DeveloperLauncher() {
  return useContext(Controls)?.launcher;
}

// Only report a committed dashboard visit. Strict Mode cancels its first frame.
export function DeveloperHomeReady() {
  const setVisited = useContext(Controls)?.setVisited;
  useEffect(() => {
    if (!setVisited) return;
    const frame = requestAnimationFrame(() => setVisited(true));
    return () => cancelAnimationFrame(frame);
  }, [setVisited]);
  return null;
}

export function useSimulatedTrail() {
  return useContext(Controls)?.trail;
}

// Development only: lets Free ride open its controller with no robot connected.
export function useRideWithoutRobot() {
  return useContext(Controls)?.rideWithoutRobot ?? false;
}

/** Development only: Free ride controls work on screen without a robot, and pretend readings play. */
export function useRidePreview() {
  const controls = useContext(Controls);
  return { unlocked: controls?.rideUnlocked ?? false, mock: controls?.rideMock ?? false };
}
