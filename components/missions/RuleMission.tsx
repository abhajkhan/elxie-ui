"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, LockKeyhole } from "lucide-react";
import { useAdventureProgress } from "@/components/adventure/useAdventureProgress";
import { ElxieRobot } from "@/components/ui/ElxieRobot";
import { ButtonLink } from "@/components/ui/primitives";
import type { Mission } from "@/data/adventures";
import { isRuleMission } from "@/lib/domain/rules";
import { RuleIntro } from "./RuleIntro";
import { RulePlayground } from "./RulePlayground";
import styles from "./RuleMission.module.css";

export type RuleMissionProps = { mission: Mission };

export function RuleMission({ mission }: RuleMissionProps) {
  const { journal } = useAdventureProgress();
  const [phase, setPhase] = useState<"intro" | "play">("intro");
  if (!isRuleMission(mission.id)) return null;
  // Unknown progress (no robot data yet) stays open for practice; known progress follows the robot.
  const locked = journal !== undefined && !journal.unlocked.has(mission.id);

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
      : <RulePlayground missionId={mission.id} onHelp={() => setPhase("intro")} />}
  </main>;
}
