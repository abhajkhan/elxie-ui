"use client";

import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { LockKeyhole, LockKeyholeOpen } from "lucide-react";
import { ButtonLink, IconButton } from "./ui/primitives";
import styles from "./SettingsAccess.module.css";

const Unlock = createContext<() => void>(() => {});
const holdMs = 1500;

// A grown-up gesture for the UI. Clerk still controls account access.
export function SettingsAccess({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const inside = pathname === "/settings" || pathname.startsWith("/settings/");
  const [unlocked, setUnlocked] = useState(false);

  useEffect(() => {
    if (inside) return () => setUnlocked(false);
  }, [inside]);

  function unlock() {
    setUnlocked(true);
    if (!inside) router.push("/settings");
  }

  return <Unlock.Provider value={unlock}>
    {inside && !unlocked ? (
      <main className="elxie-theme elxie-screen elxie-auth">
        <div className="elxie-content elxie-stack text-center">
          <h1 className="elxie-title">Grown-ups</h1>
          <p>Hold the lock for 1.5 seconds to open Settings.</p>
          <div className="justify-self-center"><SettingsLock /></div>
          <ButtonLink variant="ghost" href="/">Back to Home</ButtonLink>
        </div>
      </main>
    ) : children}
  </Unlock.Provider>;
}

export function SettingsLock() {
  const unlock = useContext(Unlock);
  const timer = useRef<number | null>(null);
  const [state, setState] = useState<"idle" | "holding" | "hint" | "open">("idle");

  function cancel() {
    if (timer.current === null) return;
    window.clearTimeout(timer.current);
    timer.current = null;
    setState("hint");
  }

  useEffect(() => {
    window.addEventListener("blur", cancel);
    document.addEventListener("visibilitychange", cancel);
    return () => {
      window.removeEventListener("blur", cancel);
      document.removeEventListener("visibilitychange", cancel);
      if (timer.current !== null) window.clearTimeout(timer.current);
    };
  }, []);

  useEffect(() => {
    if (state !== "hint") return;
    const timeout = window.setTimeout(() => setState("idle"), 2200);
    return () => window.clearTimeout(timeout);
  }, [state]);

  function start() {
    if (timer.current !== null || state === "open") return;
    setState("holding");
    timer.current = window.setTimeout(() => {
      timer.current = null;
      setState("open");
      unlock();
    }, holdMs);
  }

  return <div className={styles.wrap}>
    <IconButton label="Hold for 1.5 seconds to open Settings" title="Hold to open Settings"
      icon={state === "open" ? <LockKeyholeOpen /> : <LockKeyhole />}
      className={styles.lock} data-state={state} style={{ animationDuration: holdMs + "ms" }}
      onContextMenu={event => event.preventDefault()}
      onPointerDown={event => {
        if (event.button !== 0 || !event.isPrimary) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        start();
      }}
      onPointerMove={event => {
        if (timer.current === null || !event.isPrimary) return;
        const rect = event.currentTarget.getBoundingClientRect();
        if (event.clientX < rect.left || event.clientX > rect.right ||
            event.clientY < rect.top || event.clientY > rect.bottom) cancel();
      }}
      onPointerUp={cancel} onLostPointerCapture={cancel} onPointerCancel={cancel} onBlur={cancel}
      onKeyDown={event => {
        if (event.key === "Escape") cancel();
        if (event.key === " " || event.key === "Enter") {
          event.preventDefault();
          if (!event.repeat) start();
        }
      }}
      onKeyUp={event => { if (event.key === " " || event.key === "Enter") cancel(); }}
    />
    {state === "hint" && <span role="status" className={styles.hint}>Hold for 1.5 seconds to open Settings</span>}
  </div>;
}
