"use client";

import { useCallback, useMemo, useSyncExternalStore } from "react";
import { readAllLocalProgressSummaries, readLocalProgress, subscribeProgress } from "../domain/progressStore";
import type { LevelProgress } from "@/types/colourQuest";

export type ProgressSummary = {
  progressPercentage: number;
  completedLevels: number;
  totalLevels: number;
};

const getServerSnapshot = () => "{}";
const getSummarySnapshot = () => JSON.stringify(readAllLocalProgressSummaries());

// Serialized snapshots stay equal until storage changes, even though readers
// return new objects. The server snapshot keeps hydration independent of storage.
export function useLocalProgress(game: string) {
  const getSnapshot = useCallback(() => JSON.stringify(readLocalProgress(game)), [game]);
  const snapshot = useSyncExternalStore(subscribeProgress, getSnapshot, getServerSnapshot);
  return useMemo(() => JSON.parse(snapshot) as Record<number, LevelProgress>, [snapshot]);
}

export function useLocalProgressSummaries() {
  const snapshot = useSyncExternalStore(subscribeProgress, getSummarySnapshot, getServerSnapshot);
  return useMemo(() => JSON.parse(snapshot) as Record<string, ProgressSummary>, [snapshot]);
}
