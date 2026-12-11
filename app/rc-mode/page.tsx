"use client";
import SubPageHeader from "@/components/SubPageHeader";
import ControlPanel from "@/components/ControlPanel";
export default function RcModePage() {
  return <main className="bg-background">
    <SubPageHeader title="RC Mode" subtitle="Free Ride" backHref="/" />
    <div className="elxie-rc-content mx-auto flex max-w-md flex-col px-4 pb-2"><ControlPanel mode="free-ride" /></div>
  </main>;
}
