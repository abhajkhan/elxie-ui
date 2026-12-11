"use client";
import SubPageHeader from "@/components/SubPageHeader";
import ControlPanel from "@/components/ControlPanel";
export default function RcModePage() {
  return <main className="elxie-page"><SubPageHeader title="Free ride" subtitle="Robot controller" backHref="/" />
    <div className="elxie-ride-content elxie-stack"><ControlPanel mode="free-ride" appearance="companion" /></div>
  </main>;
}
