"use client";
import SubPageHeader from "@/components/SubPageHeader";
import ControlPanel from "@/components/ControlPanel";
import styles from "./ride.module.css";
export default function RcModePage() {
  return <main className={`elxie-page ${styles.page}`}><SubPageHeader title="Free ride" subtitle="Robot controller" backHref="/" />
    <div className="elxie-ride-content elxie-stack"><ControlPanel mode="free-ride" appearance="companion" /></div>
  </main>;
}
