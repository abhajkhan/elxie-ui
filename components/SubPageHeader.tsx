"use client";
import Link from "next/link";
import { ChevronLeft, Bluetooth } from "lucide-react";
import { useBleConnection } from "@/context/BleContext";

type SubPageHeaderProps = { title: string; subtitle?: string; backHref: string; onBack?: () => void };
export default function SubPageHeader({ title, subtitle, backHref, onBack }: SubPageHeaderProps) {
  const { status, openModal } = useBleConnection();
  const connected = status === "connected";
  return <nav className="elxie-theme elxie-subnav" aria-label="Page controls">
    <Link href={backHref} onNavigate={onBack ? event => {
      event.preventDefault();
      onBack();
    } : undefined} aria-label="Go back" className="elxie-back"><ChevronLeft size={24} aria-hidden="true" /></Link>
    <div className="elxie-subtitle-group">
      <p className="elxie-subtitle" title={title}>{title}</p>
      {subtitle && <p className="elxie-subdescription" title={subtitle}>{subtitle}</p>}
    </div>
    <button type="button" className="elxie-connect elxie-connect-icon" data-connected={connected || undefined} onClick={openModal} disabled={connected} aria-label={connected ? "Robot connected" : "Connect robot"}>
      <Bluetooth size={22} aria-hidden="true" />
    </button>
  </nav>;
}
