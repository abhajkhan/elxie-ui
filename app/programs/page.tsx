"use client";

import { useSyncExternalStore } from "react";
import { Blocks, FolderOpen } from "lucide-react";
import { ButtonLink, Card } from "@/components/ui/primitives";
import { ElxieRobot } from "@/components/ui/ElxieRobot";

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
  return <main className="elxie-page"><div className="elxie-content elxie-stack">
    <h1 className="elxie-title">Programs</h1>
    <Card tone="teal" className="elxie-stack text-center">
      <ElxieRobot size={144} className="mx-auto" floating />
      <h2 className="elxie-section-title">Build with ELXIE Blocks</h2>
      <p>Snap blocks together, then connect ELXIE to run your program.</p>
      <ButtonLink href="/playground/blocks?from=programs" icon={<Blocks />}>{name ? "Open editor" : "Start a program"}</ButtonLink>
    </Card>
    <h2 className="elxie-section-title">My programs</h2>
    <Card className="elxie-stack">
      {name ? <>
        <p className="elxie-caption">Last workspace on this device</p>
        <ButtonLink href="/playground/blocks?from=programs" variant="outline" icon={<FolderOpen />}>{name}</ButtonLink>
      </> : <p>Your latest workspace will appear here when you edit a program on this device.</p>}
      <p className="elxie-caption">Use the editor’s Save and Open controls to keep multiple programs as files.</p>
    </Card>
  </div></main>;
}
