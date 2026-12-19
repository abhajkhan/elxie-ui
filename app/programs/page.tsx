"use client";

import { useSyncExternalStore } from "react";
import { FolderOpen } from "lucide-react";
import { ButtonLink } from "@/components/ui/primitives";
import { GlossyButton } from "@/components/ui/GlossyButton";
import { ElxieRobot } from "@/components/ui/ElxieRobot";
import scenery from "../illustrated-page.module.css";
import styles from "./Programs.module.css";

function subscribe(refresh: () => void) {
  window.addEventListener("storage", refresh);
  return () => window.removeEventListener("storage", refresh);
}

// The embedded Blocks editor autosaves one workspace on this device.
function currentProject() {
  try {
    const project = JSON.parse(localStorage.getItem("elxie.blocks.project.v1") ?? "null");
    if (project?.workspace) return String(project.name || "My ELXIE program");
  } catch { /* The editor can still open with a fresh workspace. */ }
  return null;
}

export default function ProgramsPage() {
  const name = useSyncExternalStore(subscribe, currentProject, () => null);
  return <main className={`elxie-page ${scenery.programs}`}><div className={`elxie-content ${styles.programs}`}>
    <h1 className="elxie-title">Programs</h1>
    <section className={styles.hero} aria-labelledby="programs-build">
      <ElxieRobot size={144} className={styles.robot} floating />
      <div className={styles.intro}>
        <h2 id="programs-build">Build with ELXIE Blocks</h2>
        <p>Snap blocks together. Then connect ELXIE to run your program.</p>
        <GlossyButton href="/playground/blocks?from=programs" icon="blocks">
          {name ? "Open editor" : "Start a program"}
        </GlossyButton>
      </div>
    </section>
    <section className={styles.saved} aria-labelledby="my-programs">
      <h2 id="my-programs"><FolderOpen aria-hidden="true" /> My programs</h2>
      {name ? <>
        <p>Last workspace on this device</p>
        <ButtonLink href="/playground/blocks?from=programs" variant="outline" icon={<FolderOpen />}>{name}</ButtonLink>
      </> : <p>Your latest program will appear here when you edit it on this device.</p>}
      <p className={styles.tip}>In the editor, use <strong>Save</strong> and <strong>Open</strong> to keep multiple programs as files.</p>
    </section>
  </div></main>;
}
