"use client";

import { useEffect, useState } from "react";
import { Check, CircleHelp, Gamepad2, LogOut, Pencil, Play, Send, Smartphone, Star, Timer, X } from "lucide-react";
import { ElxieRobot } from "@/components/ui/ElxieRobot";
import { Modal } from "@/components/ui/Modal";
import { Button, IconButton, StatusPill } from "@/components/ui/primitives";
import { clockText, countLabel, missionMessage, sceneArt, type MissionInput, type MissionState } from "@/lib/domain/ruleMission";
import { ruleTrigger, type MissionCommand } from "@/lib/domain/rules";
import { CommandPicker, commandOptions } from "./CommandPicker";
import play from "./RulePlayground.module.css";
import styles from "./RuleLive.module.css";

export type RuleLiveProps = {
  mission: MissionState;
  /** The remote plays, and the app may take over now. */
  canJoin: boolean;
  onJoin: () => Promise<void>;
  onRule: (command: MissionCommand) => Promise<void>;
  onInput: (input: MissionInput) => Promise<void>;
  /** Opens ELXIE's guide again. */
  onHelp: () => void;
};

const GUARD_BONUS_MS = 60_000;

/** Counts on from the time ELXIE reported. Give it a new key for every report. */
function GuardClock({ fromMs }: { fromMs: number }) {
  const [elapsed, setElapsed] = useState(0);
  useEffect(() => {
    const start = performance.now();
    const timer = window.setInterval(() => setElapsed(performance.now() - start), 250);
    return () => window.clearInterval(timer);
  }, []);
  const ms = fromMs + elapsed;
  return <StatusPill tone={ms >= GUARD_BONUS_MS ? "success" : "info"} icon={<Timer size={14} />}>{clockText(ms)}</StatusPill>;
}

/** The game on ELXIE, as it happens. ELXIE decides everything; the buttons are the child's remote. */
export function RuleLive({ mission, canJoin, onJoin, onRule, onInput, onHelp }: RuleLiveProps) {
  const { missionId, phase, player, rule, scene, seq, stars, guardMs, note } = mission;
  const [picked, setPicked] = useState<{ turn: string; command: MissionCommand }>({ turn: "", command: "stop" });
  const [busy, setBusy] = useState(false);
  const [failedAt, setFailedAt] = useState<number | null>(null);
  const [leaving, setLeaving] = useState(false);

  // Every scene starts at STOP again, as on ELXIE.
  const turn = `${scene}${mission.anotherIdea}`;
  const command = picked.turn === turn ? picked.command : "stop";
  const message = missionMessage(mission);
  const appPlays = player === "app";
  const reacting = rule !== null && (note === "worked" || note === "justForFun" || note === "starEarned" || phase === "result");

  // A refused button means that ELXIE has moved on; its next state clears the message.
  const press = async (action: () => Promise<void>) => {
    setBusy(true);
    setFailedAt(null);
    try {
      await action();
    } catch {
      setFailedAt(seq);
    } finally {
      setBusy(false);
    }
  };
  const input = (value: MissionInput) => press(() => onInput(value));

  return <div className={play.play}>
    <header className={play.status}>
      <StatusPill tone={mission.count >= mission.goal ? "success" : "neutral"}>{countLabel(mission)}</StatusPill>
      {guardMs !== null && <GuardClock key={seq} fromMs={guardMs} />}
      <span className={styles.stars} role="img" aria-label={`${stars} of 3 stars in this game`}>
        {[1, 2, 3].map(n => <Star key={n} size={22} data-won={stars >= n || undefined} />)}
      </span>
      {appPlays && phase === "picking" && <IconButton className={play.help} label="Show ELXIE's guide again" icon={<CircleHelp />} variant="ghost" onClick={onHelp} />}
    </header>

    <section className={`${play.stage} ${styles.stage}`} data-phase={phase} aria-label="What ELXIE is doing">
      <div className={play.floor} />
      <div className={styles.say} role="status">
        <h2>{message.title}</h2>
        <p>{message.detail}</p>
      </div>
      <div className={play.robot}>
        <span key={seq} className={play.body} data-reaction={reacting ? rule : undefined}><ElxieRobot size={96} /></span>
        {phase === "running" && <span className={play.echo} aria-hidden="true"><i /><i /></span>}
      </div>
      {scene && <span className={styles.scene} aria-hidden="true">{sceneArt[scene].emoji}</span>}
    </section>

    {appPlays && phase === "picking"
      ? <CommandPicker missionId={missionId} value={command} disabled={busy} onChange={next => setPicked({ turn, command: next })} />
      : rule && (phase === "running" || phase === "waiting") && <p className={`${play.rule} ${styles.sent}`}>
        <span className={play.line} data-kind="if"><b>IF</b> {ruleTrigger(rule)}</span>
        <span className={play.line} data-kind="then"><b>THEN</b> {commandOptions[rule].label}</span>
      </p>}

    <footer className={play.bar}>
      {failedAt === seq && <p className={play.message} role="alert">ELXIE didn’t take that. Look at ELXIE and try again.</p>}
      {appPlays ? <div className={styles.buttons}>
        {phase === "picking" && <Button icon={<Send />} disabled={busy} onClick={() => press(() => onRule(command))}>Send to ELXIE</Button>}
        {phase === "waiting" && <Button icon={<Play />} disabled={busy} onClick={() => input("goOn")}>Go on</Button>}
        {(phase === "running" || phase === "waiting") &&
          <Button variant={phase === "running" ? "primary" : "outline"} icon={<Pencil />} disabled={busy} onClick={() => input("changeRule")}>Change rule</Button>}
        {phase === "asking" && <>
          <Button icon={<Check />} disabled={busy} onClick={() => input("yes")}>Yes!</Button>
          <Button variant="outline" icon={<X />} disabled={busy} onClick={() => input("no")}>No</Button>
        </>}
        {phase !== "saving" && phase !== "inviting" && <Button className={styles.leave} variant="ghost" icon={<LogOut />} onClick={() => setLeaving(true)}>Leave</Button>}
      </div> : <div className={styles.buttons}>
        <p className={play.message}><Gamepad2 size={18} aria-hidden="true" />
          {player === "none" ? "Joining ELXIE…" : canJoin ? "The remote is playing. Want to play here?" : "The remote is playing. Press B on it to play here instead."}</p>
        {canJoin && <Button icon={<Smartphone />} disabled={busy} onClick={() => press(onJoin)}>Play here</Button>}
      </div>}
    </footer>

    {leaving && appPlays && <Modal title="Leave the mission?" onClose={() => setLeaving(false)}>
      <p className="elxie-body">{stars ? "ELXIE saves the stars you won in this game." : "You haven’t won a star in this game yet."}</p>
      <Button fullWidth onClick={() => setLeaving(false)}>Keep playing</Button>
      <Button fullWidth variant="outline" onClick={() => { setLeaving(false); void input("leave"); }}>Leave</Button>
    </Modal>}
  </div>;
}
