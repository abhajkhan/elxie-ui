"use client";

import { Bell, ChevronsRight, CircleStop, PartyPopper, RotateCw, Smile, Undo2, type LucideIcon } from "lucide-react";
import { missionCommands, ruleTrigger, type MissionCommand, type RuleMissionId } from "@/lib/domain/rules";
import styles from "./RulePlayground.module.css";

export type CommandPickerProps = {
  missionId: RuleMissionId;
  value: MissionCommand;
  disabled?: boolean;
  onChange: (command: MissionCommand) => void;
};

export const commandOptions: Record<MissionCommand, { label: string; icon: LucideIcon }> = {
  stop: { label: "Stop", icon: CircleStop },
  back: { label: "Back", icon: Undo2 },
  happy: { label: "Happy", icon: PartyPopper },
  beep: { label: "Beep", icon: Bell },
  face: { label: "Face", icon: Smile },
  spin: { label: "Spin", icon: RotateCw },
  go: { label: "Go", icon: ChevronsRight },
};

/** The child's rule: the THEN to choose, and the IF that goes with it. */
export function CommandPicker({ missionId, value, disabled = false, onChange }: CommandPickerProps) {
  return <section className={styles.rule} aria-label="Your rule">
    <p className={styles.line} data-kind="if"><b>IF</b> {ruleTrigger(value)}</p>
    <div className={styles.line} data-kind="then">
      <b>THEN</b>
      <div role="radiogroup" aria-label="THEN">
        {missionCommands[missionId].map(command => {
          const { label, icon: Icon } = commandOptions[command];
          return <button key={command} type="button" role="radio" aria-checked={value === command} disabled={disabled}
            onClick={() => onChange(command)}><Icon size={18} aria-hidden="true" />{label}</button>;
        })}
      </div>
    </div>
  </section>;
}
