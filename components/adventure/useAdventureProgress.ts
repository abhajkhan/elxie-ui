"use client";

import { useContext, useMemo } from "react";
import { useBleConnection } from "@/context/BleContext";
import { adventureProgress, missionProfileForExplorer } from "@/data/adventures";
import { ExplorerContext } from "@/features/auth-family/FamilySetup";
import { useSimulatedTrail } from "@/features/controls/DeveloperSlots";

export function useAdventureProgress() {
  const explorer = useContext(ExplorerContext);
  const { missionView, status } = useBleConnection();
  const simulation = useSimulatedTrail();
  // Opening stops in the developer panel overrides real robot data so the unlocked UI can be seen.
  const forced = Boolean(simulation?.length);
  const profile = forced ? undefined : missionProfileForExplorer(missionView, explorer?.robotId, explorer?.child.robotProfileId);
  const preview = forced || status === "disconnected" ? simulation : undefined;
  const progress = useMemo(() => adventureProgress(profile, preview), [profile, preview]);
  return { ...progress, child: explorer?.child };
}
