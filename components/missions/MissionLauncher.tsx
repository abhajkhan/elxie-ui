"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Button } from "@/components/ui/primitives";
import { Modal } from "@/components/ui/Modal";
import { useBleConnection, useRuleMission } from "@/context/BleContext";
import { leftBehind, missionLaunch, rulePagePath } from "@/lib/domain/ruleMission";
import { usePageVisible } from "./usePageVisible";

/**
 * Opens the rule page when a mission 3.3-3.5 starts on ELXIE. The page itself joins the mission.
 * Leaving the page in the middle of a game asks what to do: ELXIE is still waiting, or rolling.
 */
export function MissionLauncher() {
  const router = useRouter();
  const pathname = usePathname();
  const { selectionKind } = useBleConnection();
  const { mission, sendMissionInput } = useRuleMission();
  // Nobody sees a hidden page: ELXIE then lets the remote play.
  const visible = usePageVisible();
  const [declined, setDeclined] = useState<string | null>(null);
  const launch = visible ? missionLaunch(mission, selectionKind, pathname) : "none";
  const path = mission ? rulePagePath(mission.missionId) : null;

  useEffect(() => {
    if (launch === "open" && path) router.push(path);
  }, [launch, path, router]);

  if (mission && leftBehind(mission, pathname)) {
    const back = () => router.push(rulePagePath(mission.missionId));
    return <Modal title="ELXIE is still playing" onClose={back}>
      <p className="elxie-body">Mission {mission.missionId} is still open. If you leave, ELXIE saves the stars you won in this game.</p>
      <Button fullWidth onClick={back}>Back to the mission</Button>
      <Button fullWidth variant="outline" onClick={() => { void sendMissionInput(mission.attemptId, "leave").catch(() => {}); }}>Leave the mission</Button>
    </Modal>;
  }
  if (launch !== "ask" || !mission || !path || declined === mission.attemptId) return null;
  const decline = () => setDeclined(mission.attemptId);
  return <Modal title="Mission started, open it?" onClose={decline}>
    <p className="elxie-body">ELXIE is ready for mission {mission.missionId}. Anything you haven&apos;t saved here will be lost.</p>
    <Button fullWidth onClick={() => router.push(path)}>Open mission</Button>
    <Button fullWidth variant="outline" onClick={decline}>Stay here</Button>
  </Modal>;
}
