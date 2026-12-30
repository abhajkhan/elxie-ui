import type { ProductChannel } from "./productChannel";
import { missionOver, type MissionState } from "../domain/ruleMission";

/** Is `next` older than `current`? Same attempt only; seq is 16 bits and wraps. */
function isOlder(next: MissionState, current: MissionState) {
  return next.attemptId === current.attemptId && ((next.seq - current.seq) & 0xffff) > 0x7fff;
}

/**
 * Follows the rule mission on ELXIE. Every event carries the whole state, so a lost one is repaired by the
 * next; the state is read once at the start, and again when the robot's activity changes in case the last
 * event was lost. A finished mission stays (its stars are still on screen) until the next one opens.
 */
export function watchRuleMission(channel: ProductChannel, onState: (state: MissionState | null) => void) {
  let state: MissionState | null = null;
  let events = 0;
  let closed = false;

  function publish(next: MissionState | null) {
    state = next;
    onState(next);
  }

  async function read() {
    const before = events;
    try {
      const { mission } = await channel.request<{ mission: MissionState | null }>("mission.getState");
      if (closed || events !== before) return; // an event is newer than this reply
      if (mission) {
        if (!state || mission.attemptId !== state.attemptId || mission.seq !== state.seq) publish(mission);
      } else if (state && !missionOver(state)) publish(null);
    } catch {
      // The next event or activity change repairs it. A lost connection closes this watcher.
    }
  }

  const unsubscribe = channel.subscribe<MissionState>("mission.stateChanged", next => {
    if (state && isOlder(next, state)) return;
    events++;
    publish(next);
  });
  const unsubscribeActivity = channel.subscribe("device.stateChanged", () => { if (state && !missionOver(state)) void read(); });
  void read();
  return () => { closed = true; unsubscribe(); unsubscribeActivity(); };
}
