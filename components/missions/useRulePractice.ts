"use client";

import { useCallback, useState } from "react";
import { HAND_AWAY_CM, ruleFires, SEE_CM, type MissionCommand } from "@/lib/domain/rules";

// Practice without ELXIE. It never writes progress: stars only ever arrive from ELXIE.
export function useRulePractice(command: MissionCommand) {
  const [running, setRunning] = useState(false);
  const [handCm, setHandCm] = useState<number>(HAND_AWAY_CM);
  const [tried, setTried] = useState<readonly MissionCommand[]>([]);
  const [reactionId, setReactionId] = useState(0);

  const react = () => {
    setTried(list => list.includes(command) ? list : [...list, command]);
    setReactionId(id => id + 1);
  };
  const run = () => {
    setRunning(true);
    if (command === "go" && handCm > SEE_CM) react(); // the road is clear already
  };
  const stop = useCallback(() => {
    setRunning(false);
    setHandCm(HAND_AWAY_CM);
    setReactionId(0);
  }, []);
  const placeHand = (cm: number) => {
    setHandCm(cm);
    if (running && ruleFires(command, handCm, cm)) react();
  };

  return { running, handCm, tried, reactionId, run, stop, placeHand };
}
