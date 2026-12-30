"use client";

import { useContext, useState } from "react";
import { Bell, CircleHelp, CircleStop, Hand, Play, Radar, RotateCw, Send, ShieldCheck, Smile, Square, Timer, type LucideIcon } from "lucide-react";
import { useBleBattery, useBleConnection } from "@/context/BleContext";
import { ExplorerContext } from "@/features/auth-family/FamilySetup";
import { ElxieRobot } from "@/components/ui/ElxieRobot";
import { Button, IconButton, StatusPill } from "@/components/ui/primitives";
import {
  defaultRule, describeRule, distanceChoices, faceChoices, handPositions, HAND_AWAY_CM, reactionLabel, ruleMissions,
  sendReadiness, validateRule, type ActionKind, type FaceKind, type Rule, type RuleMissionId, type TriggerKind,
} from "@/lib/domain/rules";
import { useRulePractice } from "./useRulePractice";
import styles from "./RulePlayground.module.css";

export type RulePlaygroundProps = {
  missionId: RuleMissionId;
  /** Opens ELXIE's guide again. */
  onHelp: () => void;
  /** Sends the rule to ELXIE. Absent while ELXIE is not waiting for one from this app. */
  onSend?: (rule: Rule) => Promise<void>;
};

const triggerOptions: Record<TriggerKind, { label: string; icon: LucideIcon }> = {
  front: { label: "Bat Ears see", icon: Radar },
  touch: { label: "Head touched", icon: Hand },
};
const actionOptions: Record<ActionKind, { label: string; icon: LucideIcon }> = {
  stop: { label: "Stop", icon: CircleStop },
  beep: { label: "Beep", icon: Bell },
  face: { label: "Face", icon: Smile },
  spin: { label: "Spin", icon: RotateCw },
};
const faceEmoji: Record<FaceKind, string> = { happy: "😀", surprised: "😮", sleepy: "😴" };

function withTrigger(rule: Rule, kind: TriggerKind): Rule {
  return { ...rule, trigger: kind === "touch" ? { kind } : { kind, maxCm: 20 } };
}

function withAction(rule: Rule, kind: ActionKind): Rule {
  return { ...rule, action: kind === "face" ? { kind, face: "happy" } : { kind } };
}

function handLabel(cm: number) {
  return cm === HAND_AWAY_CM ? "Away" : `${cm} cm`;
}

export function RulePlayground({ missionId, onHelp, onSend }: RulePlaygroundProps) {
  const config = ruleMissions[missionId];
  const { status } = useBleConnection();
  const { robot } = useBleBattery();
  const explorer = useContext(ExplorerContext);
  const [rule, setRule] = useState<Rule>(() => defaultRule(missionId));
  const [sent, setSent] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const practice = useRulePractice(missionId, rule);

  const problem = validateRule(missionId, rule);
  const readiness = sendReadiness({ connected: status === "connected", batteryPct: robot, cardMatches: Boolean(explorer) });
  // ELXIE looks 20 cm ahead and has no head-touch rule.
  const elxieKnows = rule.trigger.kind === "front" && rule.trigger.maxCm === 20;
  const canSend = Boolean(onSend) && readiness.ok && !problem && elxieKnows;
  const sendNote = !readiness.ok ? readiness.reason : !onSend ? "Start this mission on ELXIE to send your rule."
    : !elxieKnows ? "ELXIE can only use Bat Ears and Middle." : "";
  const { summary, armed, lastFired } = practice;
  const touchRule = rule.trigger.kind === "touch";
  const message = problem ?? sendError
    ?? (armed ? (touchRule ? "Running! Tap ELXIE's head." : "Running! Tap a spot to move the hand.")
      : "Build your rule, then press Run.");

  const edit = (next: Rule) => {
    setRule(next);
    setSent(false);
    setSendError(null);
    practice.reset();
  };

  const send = async () => {
    if (!onSend || !canSend) return;
    try {
      await onSend(rule);
      setSent(true);
    } catch {
      setSendError("ELXIE didn't take that rule. Look at ELXIE and try again.");
    }
  };

  return <div className={styles.play}>
    <header className={styles.status}>
      <StatusPill tone={summary.baseDone ? "success" : "neutral"}>Fired {summary.fires}/{config.fires}</StatusPill>
      {config.distinctActions !== undefined &&
        <StatusPill tone={summary.actionsDone ? "success" : "neutral"}>Actions {summary.distinctActions}/{config.distinctActions}</StatusPill>}
      {config.guardSeconds !== undefined &&
        <StatusPill tone={summary.guardDone ? "success" : armed ? "info" : "neutral"} icon={<Timer size={14} />}>{practice.armedSeconds}/{config.guardSeconds}s</StatusPill>}
      <IconButton className={styles.help} label="Show ELXIE's guide again" icon={<CircleHelp />} variant="ghost" onClick={onHelp} />
    </header>

    <section className={styles.stage} data-armed={armed || undefined} aria-label="Practice stage">
      <div className={styles.floor} />
      <button type="button" className={styles.robot} disabled={!touchRule} onClick={practice.touchHead}
        aria-label={touchRule ? "Touch ELXIE's head" : "ELXIE"}>
        <span key={practice.reactionId} className={styles.body} data-reaction={lastFired ? lastFired.action.kind : undefined}>
          <ElxieRobot size={84} />
        </span>
        {armed && <span className={styles.echo} aria-hidden="true"><i /><i /></span>}
        {lastFired && <span key={`b${practice.reactionId}`} className={styles.bubble} aria-live="polite">
          {lastFired.action.kind === "face" ? faceEmoji[lastFired.action.face] : ""} {reactionLabel(lastFired.action)}
        </span>}
      </button>
      {!touchRule && <div className={styles.spots} role="group" aria-label="Where is the hand?">
        {handPositions.map(cm => <button key={cm} type="button" className={styles.spot}
          aria-pressed={practice.handCm === cm} onClick={() => practice.placeHand(cm)}>
          {practice.handCm === cm ? <Hand size={30} aria-hidden="true" /> : <i aria-hidden="true" />}
          <small>{handLabel(cm)}</small>
        </button>)}
      </div>}
    </section>

    <section className={styles.rule} aria-label="Your rule">
      <div className={styles.line} data-kind="if">
        <b>IF</b>
        <div role="radiogroup" aria-label="IF">
          {config.triggers.map(kind => {
            const { label, icon: Icon } = triggerOptions[kind];
            return <button key={kind} type="button" role="radio" aria-checked={rule.trigger.kind === kind}
              disabled={config.triggers.length === 1} onClick={() => edit(withTrigger(rule, kind))}>
              <Icon size={18} aria-hidden="true" />{label}
            </button>;
          })}
        </div>
        {rule.trigger.kind === "front" && <div role="radiogroup" aria-label="How near?">
          {distanceChoices.map(choice => <button key={choice.id} type="button" role="radio"
            aria-checked={rule.trigger.kind === "front" && rule.trigger.maxCm === choice.cm}
            onClick={() => edit({ ...rule, trigger: { kind: "front", maxCm: choice.cm } })}>
            {choice.label}
          </button>)}
        </div>}
      </div>
      <div className={styles.line} data-kind="then">
        <b>THEN</b>
        <div role="radiogroup" aria-label="THEN">
          {config.actions.map(kind => {
            const { label, icon: Icon } = actionOptions[kind];
            return <button key={kind} type="button" role="radio" aria-checked={rule.action.kind === kind}
              disabled={config.actions.length === 1} onClick={() => edit(withAction(rule, kind))}>
              <Icon size={18} aria-hidden="true" />{label}
            </button>;
          })}
        </div>
        {rule.action.kind === "face" && <div role="radiogroup" aria-label="Which face?">
          {faceChoices.map(face => <button key={face} type="button" role="radio"
            aria-checked={rule.action.kind === "face" && rule.action.face === face}
            aria-label={face} onClick={() => edit({ ...rule, action: { kind: "face", face } })}>{faceEmoji[face]}</button>)}
        </div>}
      </div>
      <p className={styles.sentence}>{problem ?? describeRule(rule)}</p>
    </section>

    <footer className={styles.bar}>
      <p className={styles.message} role="status"><ShieldCheck size={15} aria-hidden="true" />{message}</p>
      <div className={styles.buttons}>
        <Button icon={<Play />} onClick={practice.run} disabled={armed || Boolean(problem)}>Run</Button>
        <Button variant="danger" icon={<Square />} onClick={practice.stop} disabled={!armed}>Stop</Button>
        <Button variant="outline" icon={<Send />} onClick={send} disabled={!canSend} title={sendNote || undefined}
          aria-describedby={sendNote ? "rule-send-note" : undefined}>{sent ? "Sent!" : "Send"}</Button>
      </div>
      {sendNote && <span id="rule-send-note" className="sr-only">{sendNote}</span>}
    </footer>
  </div>;
}
