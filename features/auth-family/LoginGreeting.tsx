"use client";

import Image from "next/image";
import { useEffect, useRef } from "react";
import { Sparkle } from "lucide-react";
import { ElxieRobot } from "@/components/ui/ElxieRobot";
import styles from "./LoginGreeting.module.css";

export default function LoginGreeting({ onDismiss, playbackRate = 1 }: { onDismiss: () => void; playbackRate?: 1 | 0.5 }) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    if (playbackRate !== 1) {
      for (const animation of dialog.getAnimations({ subtree: true })) {
        animation.playbackRate = playbackRate;
      }
    }
    const timer = window.setTimeout(onDismiss, 3600 / playbackRate);
    return () => {
      window.clearTimeout(timer);
      dialog.close();
    };
  }, [onDismiss, playbackRate]);

  return <dialog ref={ref} className={`elxie-theme ${styles.greeting}`}
    aria-labelledby="elxie-hello" onCancel={onDismiss}>
    <button type="button" className={styles.stage} onClick={onDismiss} aria-label="Skip greeting">
      <span className={styles.robot}>
        <ElxieRobot size={280} loading="eager" />
        <Image className={styles.hand} src="/brand/elxie-wave.svg" alt="" width={72} height={72} unoptimized loading="eager" />
        <span className={styles.bubble} id="elxie-hello">Hi, I’m ELXIE!</span>
        <Sparkle className={styles.star} aria-hidden="true" />
        <Sparkle className={styles.smallStar} aria-hidden="true" />
      </span>
      <span className={styles.skip}>Tap to skip</span>
    </button>
  </dialog>;
}
