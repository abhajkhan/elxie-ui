import type { Ref } from "react";
import { ElxieRobot } from "@/components/ui/ElxieRobot";
import styles from "./RideStage.module.css";

const DEAD_ZONE = 0.08;

/**
 * Moves the stage with the joystick by writing CSS variables, so steering
 * never re-renders the control panel. Visual only: it sends nothing to the robot.
 */
export function setRideMotion(stage: HTMLElement | null, dx = 0, dy = 0) {
  if (!stage) return;
  const moving = Math.abs(dx) >= DEAD_ZONE || Math.abs(dy) >= DEAD_ZONE;
  stage.style.setProperty("--dx", moving ? dx.toFixed(3) : "0");
  stage.style.setProperty("--dy", moving ? dy.toFixed(3) : "0");
  stage.dataset.motion = !moving ? "idle"
    : Math.abs(dy) >= Math.abs(dx) ? dy > 0 ? "forward" : "reverse"
    : "turn";
}

/** ELXIE on a little road, leaning, zooming and kicking up dust as the joystick moves. */
export function RideStage({ ref, live, sudden }: { ref?: Ref<HTMLDivElement>; live: boolean; sudden: boolean }) {
  return <div ref={ref} className={styles.stage} data-motion="idle" data-live={live || undefined} data-sudden={sudden || undefined}>
    <span className={styles.glow} />
    <span className={styles.ground}><span className={styles.road} /></span>
    <span className={styles.streaks}>{Array.from({ length: 6 }, (_, i) => <span key={i} />)}</span>
    <span className={styles.rider}>
      <span className={styles.dust}><span /><span /><span /></span>
      <span className={styles.rumble}><ElxieRobot size={220} loading="eager" className={styles.robot} /></span>
    </span>
    <span role="status">
      {sudden && <span className={styles.thought}>Sudden motion detected!</span>}
    </span>
    {!sudden && <span className={styles.bubble} aria-hidden="true">
      <span data-say="offline">Connect me to ride!</span>
      <span data-say="idle">Ready when you are!</span>
      <span data-say="forward">Zoom zoom!</span>
      <span data-say="reverse">Beep beep, backing up!</span>
      <span data-say="turn">Wheee!</span>
    </span>}
  </div>;
}
