"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { fires, HAND_AWAY_CM, summarizePractice, type Rule, type RuleMissionId } from "@/lib/domain/rules";

// Practice mode stands in for the robot's "rule fired" reports until the app/robot messages exist.
// It never writes progress: stars only ever arrive from ELXIE.
export function useRulePractice(missionId: RuleMissionId, rule: Rule) {
  const [fired, setFired] = useState<Rule[]>([]);
  const [armed, setArmed] = useState(false);
  const [handCm, setHandCm] = useState<number>(HAND_AWAY_CM);
  const [armedSeconds, setArmedSeconds] = useState(0);
  const [reactionId, setReactionId] = useState(0);
  const handRef = useRef(HAND_AWAY_CM);

  useEffect(() => {
    if (!armed) return;
    const timer = window.setInterval(() => setArmedSeconds(seconds => seconds + 1), 1000);
    return () => window.clearInterval(timer);
  }, [armed]);

  const summary = useMemo(() => summarizePractice(missionId, fired, armedSeconds), [missionId, fired, armedSeconds]);

  const fire = useCallback(() => {
    setFired(list => [...list, rule]);
    setReactionId(id => id + 1);
  }, [rule]);

  const run = useCallback(() => setArmed(true), []);
  const stop = useCallback(() => setArmed(false), []);

  const placeHand = useCallback((cm: number) => {
    const before = handRef.current;
    handRef.current = cm;
    setHandCm(cm);
    // A rule fires when the hand comes into range, not for every tap while it stays there.
    if (armed && fires(rule, { kind: "hand", cm }) && !fires(rule, { kind: "hand", cm: before })) fire();
  }, [armed, rule, fire]);

  const touchHead = useCallback(() => {
    if (armed && fires(rule, { kind: "touch" })) fire();
  }, [armed, rule, fire]);

  const reset = useCallback(() => {
    setFired([]);
    setArmed(false);
    setHandCm(HAND_AWAY_CM);
    handRef.current = HAND_AWAY_CM;
    setArmedSeconds(0);
    setReactionId(0);
  }, []);

  return { fired, lastFired: fired.at(-1) ?? null, armed, handCm, armedSeconds, reactionId, summary, run, stop, placeHand, touchHead, reset };
}
