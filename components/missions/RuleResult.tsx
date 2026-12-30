import { Star } from "lucide-react";
import { ElxieRobot } from "@/components/ui/ElxieRobot";
import { Button, ButtonLink } from "@/components/ui/primitives";
import { missionMessage, type MissionState } from "@/lib/domain/ruleMission";
import styles from "./RuleLive.module.css";

export type RuleResultProps = { mission: MissionState; onPractice: () => void };

/** The mission is over. The stars shown are the ones ELXIE has saved. */
export function RuleResult({ mission, onPractice }: RuleResultProps) {
  const { title, detail } = missionMessage(mission);
  const won = mission.phase === "done";
  return <section className={styles.result} aria-label="Result">
    <ElxieRobot size={120} floating={won} />
    {won && <span className={styles.bigStars} role="img" aria-label={`${mission.stars} of 3 stars`}>
      {[1, 2, 3].map(n => <Star key={n} size={56} data-won={mission.stars >= n || undefined} />)}
    </span>}
    <div role="status"><h2>{title}</h2><p>{detail}</p></div>
    <ButtonLink href="/adventure" fullWidth>Back to the adventure map</ButtonLink>
    <Button variant="outline" fullWidth onClick={onPractice}>Practise here</Button>
  </section>;
}
