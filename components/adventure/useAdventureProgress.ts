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
  const profile = missionProfileForExplorer(missionView, explorer?.robotId, explorer?.child.robotProfileId);
  const preview = status === "disconnected" ? simulation : undefined;
  const progress = useMemo(() => adventureProgress(profile, preview), [profile, preview]);
  return { ...progress, child: explorer?.child };
}
