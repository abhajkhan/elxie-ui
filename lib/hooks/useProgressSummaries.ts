"use client";

import { useEffect, useState } from "react";
import { gameCatalog } from "@/data/gameCatalog";
import { fetchAndSyncProgress } from "@/lib/domain/progressStore";
import { useLocalProgressSummaries } from "./useLocalProgress";

export type { ProgressSummary } from "./useLocalProgress";

/**
 * Per-game progress summaries keyed by game id. Hydrates from local storage
 * immediately, then merges the server copy. `synced` turns true once the
 * server round-trip has settled (success or failure).
 */
export function useProgressSummaries() {
  const progress = useLocalProgressSummaries();
  const [synced, setSynced] = useState(false);

  useEffect(() => {
    // The external store provides local progress and receives synced updates.
    let isMounted = true;
    const supportedGames = gameCatalog.filter((game) => game.progressSupported);

    Promise.all(
      supportedGames.map((game) => fetchAndSyncProgress(game.slug))
    )
      .catch((error) => console.warn("[PROGRESS] Failed to sync game progress:", error))
      .finally(() => {
        if (isMounted) setSynced(true);
      });

    return () => {
      isMounted = false;
    };
  }, []);

  return { progress, synced };
}
