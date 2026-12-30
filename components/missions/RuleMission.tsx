"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, LockKeyhole } from "lucide-react";
import { useAdventureProgress } from "@/components/adventure/useAdventureProgress";
import { ElxieRobot } from "@/components/ui/ElxieRobot";
import { ButtonLink } from "@/components/ui/primitives";
import { useBleConnection, useRuleMission } from "@/context/BleContext";
import type { Mission } from "@/data/adventures";
import { isInvited, missionOver } from "@/lib/domain/ruleMission";
import { isRuleMission, type Rule } from "@/lib/domain/rules";
import { RuleIntro } from "./RuleIntro";
import { RulePlayground } from "./RulePlayground";
import { usePageVisible } from "./usePageVisible";
import styles from "./RuleMission.module.css";

export type RuleMissionProps = { mission: Mission };

export function RuleMission({ mission }: RuleMissionProps) {
  const { journal } = useAdventureProgress();
  const { selectionKind } = useBleConnection();
  const { mission: robotMission, joinMission, sendMissionRule } = useRuleMission();
  const visible = usePageVisible();
  const [phase, setPhase] = useState<"intro" | "play">("intro");
  // This mission is open on ELXIE (started there); otherwise the page is for practice.
  const live = robotMission && robotMission.missionId === mission.id && !missionOver(robotMission) ? robotMission : null;
  const attemptId = live?.attemptId;
  const joining = visible && isInvited(live, selectionKind);
  const appTurn = live?.player === "app" && live.phase === "picking";

  useEffect(() => {
    // A refused join needs no message: ELXIE says who plays, on its screen and in the next state.
    if (joining && attemptId) void joinMission(attemptId).catch(() => {});
  }, [joining, attemptId, joinMission]);

  const send = useCallback(async (rule: Rule) => {
    if (attemptId) await sendMissionRule(attemptId, rule.action.kind);
  }, [attemptId, sendMissionRule]);

  if (!isRuleMission(mission.id)) return null;
  // Unknown progress (no robot data yet) stays open for practice; known progress follows the robot, and
  // so does a mission that ELXIE has opened.
  const locked = !live && journal !== undefined && !journal.unlocked.has(mission.id);

  return <main className={`elxie-page elxie-sky-bg ${styles.page}`}>
    <header className={styles.top}>
      <Link href={`/adventure/${mission.id}`} aria-label={`Back to mission ${mission.id}`}><ArrowLeft size={20} aria-hidden="true" /></Link>
      <h1>{mission.id} · {mission.name}</h1>
    </header>
    {locked ? <section className={styles.locked}>
      <ElxieRobot size={84} floating />
      <p><LockKeyhole size={18} aria-hidden="true" /> Not yet! Finish the missions before this one on ELXIE first.</p>
      <ButtonLink href="/adventure">Back to the adventure map</ButtonLink>
    </section> : phase === "intro"
      ? <RuleIntro missionId={mission.id} onDone={() => setPhase("play")} />
      : <RulePlayground missionId={mission.id} onHelp={() => setPhase("intro")} onSend={appTurn ? send : undefined} />}
  </main>;
}
