"use client";

import { useState } from "react";
import { CircleHelp, Hand, Play, ShieldCheck, Square } from "lucide-react";
import { ElxieRobot } from "@/components/ui/ElxieRobot";
import { Button, IconButton, StatusPill } from "@/components/ui/primitives";
import { HAND_AWAY_CM, handPositions, missionCommands, reactionLabel, type MissionCommand, type RuleMissionId } from "@/lib/domain/rules";
import { CommandPicker } from "./CommandPicker";
import { useRulePractice } from "./useRulePractice";
import styles from "./RulePlayground.module.css";

export type RulePlaygroundProps = {
  missionId: RuleMissionId;
  /** ELXIE is connected: say how to play for stars. */
  connected: boolean;
  /** Opens ELXIE's guide again. */
  onHelp: () => void;
};

/** Practice on the screen, while the mission is not open on ELXIE. */
export function RulePlayground({ missionId, connected, onHelp }: RulePlaygroundProps) {
  const [command, setCommand] = useState<MissionCommand>("stop");
  const { running, handCm, tried, reactionId, run, stop, placeHand } = useRulePractice(command);

  const edit = (next: MissionCommand) => {
    setCommand(next);
    stop();
  };

  return <div className={styles.play}>
    <header className={styles.status}>
      <StatusPill tone="info">Practice</StatusPill>
      <StatusPill tone={tried.length ? "success" : "neutral"}>Tried {tried.length}/{missionCommands[missionId].length}</StatusPill>
      <IconButton className={styles.help} label="Show ELXIE's guide again" icon={<CircleHelp />} variant="ghost" onClick={onHelp} />
    </header>

    <section className={styles.stage} aria-label="Practice stage">
      <div className={styles.floor} />
      <div className={styles.robot}>
        <span key={reactionId} className={styles.body} data-reaction={reactionId ? command : undefined}><ElxieRobot size={84} /></span>
        {running && <span className={styles.echo} aria-hidden="true"><i /><i /></span>}
        {reactionId > 0 && <span key={`b${reactionId}`} className={styles.bubble} aria-live="polite">{reactionLabel[command]}</span>}
      </div>
      <div className={styles.spots} role="group" aria-label="Where is the hand?">
        {handPositions.map(cm => <button key={cm} type="button" className={styles.spot} aria-pressed={handCm === cm} onClick={() => placeHand(cm)}>
          {handCm === cm ? <Hand size={30} aria-hidden="true" /> : <i aria-hidden="true" />}
          <small>{cm === HAND_AWAY_CM ? "Away" : `${cm} cm`}</small>
        </button>)}
      </div>
    </section>

    <CommandPicker missionId={missionId} value={command} onChange={edit} />

    <footer className={styles.bar}>
      <p className={styles.message} role="status"><ShieldCheck size={15} aria-hidden="true" />
        {running ? (command === "go" ? "Running! The road is clear, so ELXIE goes." : "Running! Tap 20 cm to move the hand close.") : connected
          ? `Want stars? Start ${missionId} in ELXIE’s Games menu.` : "Want stars? Connect ELXIE, then start this mission on it."}</p>
      <div className={styles.buttons}>
        <Button icon={<Play />} onClick={run} disabled={running}>Try it</Button>
        <Button variant="outline" icon={<Square />} onClick={stop} disabled={!running}>Stop</Button>
      </div>
    </footer>
  </div>;
}
