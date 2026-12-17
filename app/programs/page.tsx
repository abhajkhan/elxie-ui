"use client";

import { useSyncExternalStore } from "react";
import { Blocks, FolderOpen } from "lucide-react";
import { ButtonLink } from "@/components/ui/primitives";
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
      <h2 id="programs-build">Build with ELXIE Blocks</h2>
      <p>Snap blocks together, then connect ELXIE to run your program.</p>
      <ButtonLink href="/playground/blocks?from=programs" icon={<Blocks />} className={styles.start}>{name ? "Open editor" : "Start a program"}</ButtonLink>
    </section>
    <h2 className="elxie-section-title">My programs</h2>
    <section className={styles.saved} aria-label="My programs">
      {name ? <>
        <p className="elxie-caption">Last workspace on this device</p>
        <ButtonLink href="/playground/blocks?from=programs" variant="outline" icon={<FolderOpen />}>{name}</ButtonLink>
      </> : <div className={styles.file}>
        <span className={styles.sticker} aria-hidden="true"><FolderOpen /></span>
        <p>Your latest workspace will appear here when you edit a program on this device.</p>
      </div>}
      <p className="elxie-caption">Use the editor’s Save and Open controls to keep multiple programs as files.</p>
    </section>
  </div></main>;
}
