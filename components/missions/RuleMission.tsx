"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, LockKeyhole } from "lucide-react";
import { useAdventureProgress } from "@/components/adventure/useAdventureProgress";
import { ElxieRobot } from "@/components/ui/ElxieRobot";
import { ButtonLink } from "@/components/ui/primitives";
import { useBleConnection, useRuleMission } from "@/context/BleContext";
import type { Mission } from "@/data/adventures";
import { canRejoin, isInvited, missionOver } from "@/lib/domain/ruleMission";
import { isRuleMission } from "@/lib/domain/rules";
import { RuleIntro } from "./RuleIntro";
import { RuleLive } from "./RuleLive";
import { RulePlayground } from "./RulePlayground";
import { RuleResult } from "./RuleResult";
import { usePageVisible } from "./usePageVisible";
import styles from "./RuleMission.module.css";

export type RuleMissionProps = { mission: Mission };

export function RuleMission({ mission }: RuleMissionProps) {
  const { journal } = useAdventureProgress();
  const { status, selectionKind } = useBleConnection();
  const { mission: robotMission, joinMission, sendMissionRule, sendMissionInput } = useRuleMission();
  const visible = usePageVisible();
  const [guide, setGuide] = useState(true);
  // The attempt played while this page was open; its result is shown here until the child closes it.
  const [seen, setSeen] = useState<string | null>(null);

  const mine = robotMission?.missionId === mission.id ? robotMission : null;
  const live = mine && !missionOver(mine) ? mine : null;
  const attemptId = live?.attemptId;
  const joining = visible && isInvited(live, selectionKind);
  if (live && live.attemptId !== seen) {
    setSeen(live.attemptId);
    setGuide(live.phase === "inviting" || live.player === "app"); // a new game starts with ELXIE's guide
  }

  useEffect(() => {
    // A refused join needs no message: ELXIE says who plays, on its screen and in the next state.
    if (joining && attemptId) void joinMission(attemptId).catch(() => {});
  }, [joining, attemptId, joinMission]);

  if (!isRuleMission(mission.id)) return null;
  const id = mission.id;
  // Unknown progress (no robot data yet) stays open for practice; known progress follows the robot, and
  // so does a mission that ELXIE has opened.
  const locked = !mine && journal !== undefined && !journal.unlocked.has(id);
  // ELXIE stands still while the guide is open; once it plays, the game is on the screen.
  const guideFits = !live || live.phase === "inviting" || (live.phase === "picking" && live.player === "app");

  function content() {
    if (locked) return <section className={styles.locked}>
      <ElxieRobot size={84} floating />
      <p><LockKeyhole size={18} aria-hidden="true" /> Not yet! Finish the missions before this one on ELXIE first.</p>
      <ButtonLink href="/adventure">Back to the adventure map</ButtonLink>
    </section>;
    if (mine && !live && mine.attemptId === seen) return <RuleResult mission={mine} onPractice={() => setSeen(null)} />;
    if (guide && guideFits) return <RuleIntro missionId={id} onDone={() => setGuide(false)} />;
    if (live) return <RuleLive key={live.attemptId} mission={live} canJoin={canRejoin(live, selectionKind)}
      onJoin={() => joinMission(live.attemptId)}
      onRule={command => sendMissionRule(live.attemptId, command)}
      onInput={input => sendMissionInput(live.attemptId, input)}
      onHelp={() => setGuide(true)} />;
    return <RulePlayground missionId={id} connected={status === "connected"} onHelp={() => setGuide(true)} />;
  }

  return <main className={`elxie-page elxie-sky-bg ${styles.page}`}>
    <header className={styles.top}>
      <Link href={`/adventure/${id}`} aria-label={`Back to mission ${id}`}><ArrowLeft size={20} aria-hidden="true" /></Link>
      <h1>{id} · {mission.name}</h1>
    </header>
    {content()}
  </main>;
}
