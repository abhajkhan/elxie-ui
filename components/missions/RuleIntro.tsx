"use client";

import { useState } from "react";
import { ArrowLeft, ArrowRight, Hand, Play, Radar, Sparkles } from "lucide-react";
import { ElxieRobot } from "@/components/ui/ElxieRobot";
import { Button } from "@/components/ui/primitives";
import type { RuleMissionId } from "@/lib/domain/rules";
import styles from "./RuleIntro.module.css";

export type RuleIntroProps = {
  missionId: RuleMissionId;
  onDone: () => void;
};

type Scene = "meet" | "hand" | "blocks" | "run";
type Step = { scene: Scene; say: string };

const common = {
  meet: { scene: "meet", say: "Hi! I'm ELXIE. These are my Bat Ears. They feel when something is in front of me." },
  hand: { scene: "hand", say: "Watch! When a hand comes close, my Bat Ears notice it." },
  blocks: { scene: "blocks", say: "A rule has two parts. IF something happens, THEN I do something. Click them together!" },
} as const satisfies Record<string, Step>;

const steps: Record<RuleMissionId, readonly Step[]> = {
  "3.3": [
    common.meet, common.hand, common.blocks,
    { scene: "run", say: "Let's teach me to STOP. Pick how near, press Run, then move the hand close!" },
  ],
  "3.4": [
    common.meet, common.blocks,
    { scene: "hand", say: "Stopping is boring! Keep the IF part and change what I do: beep, spin or make a face." },
    { scene: "run", say: "Press Run, bring the hand close and watch me. Then try a different THEN!" },
  ],
  "3.5": [
    common.meet,
    { scene: "hand", say: "I'm going to guard your treasure! Anyone who sneaks up gets noticed." },
    common.blocks,
    { scene: "run", say: "Build my guard rule and press Run. Keep me guarding for a whole minute!" },
  ],
};

export function RuleIntro({ missionId, onDone }: RuleIntroProps) {
  const list = steps[missionId];
  const [index, setIndex] = useState(0);
  const step = list[index];
  const last = index === list.length - 1;
  const words = step.say.split(" ");

  return <section className={styles.intro} aria-label="ELXIE's guide">
    <div className={styles.stage} data-scene={step.scene} aria-hidden="true">
      <span className={styles.floor} />
      <span className={styles.robot}><ElxieRobot size={104} floating /></span>
      <span className={styles.waves}><i /><i /><i /></span>
      <span className={styles.hand}><Hand size={56} strokeWidth={1.6} /></span>
      <span className={styles.ifBlock}>IF</span>
      <span className={styles.thenBlock}>THEN</span>
      <span className={styles.play}><Play size={34} fill="currentColor" /></span>
      <span className={styles.spark}><Sparkles size={22} /></span>
      <span className={styles.radar}><Radar size={22} /></span>
    </div>

    <div className={styles.speech}>
      <p key={index} aria-live="polite">
        {words.map((word, i) => <span key={i} style={{ animationDelay: `${i * 45}ms` }}>{word} </span>)}
      </p>
    </div>

    <div className={styles.dots} aria-hidden="true">
      {list.map((_, i) => <span key={i} data-on={i <= index || undefined} />)}
    </div>
    <p className="sr-only">Step {index + 1} of {list.length}</p>

    <div className={styles.actions}>
      <Button variant="ghost" onClick={onDone}>Skip</Button>
      <div className={styles.nav}>
        {index > 0 && <Button variant="outline" aria-label="Previous step" icon={<ArrowLeft />} onClick={() => setIndex(index - 1)}>Back</Button>}
        {last
          ? <Button icon={<Play />} onClick={onDone}>Let&apos;s build!</Button>
          : <Button icon={<ArrowRight />} onClick={() => setIndex(index + 1)}>Next</Button>}
      </div>
    </div>
  </section>;
}
