"use client";
import Link from "next/link";
import { UserButton } from "@clerk/nextjs";
import { Bluetooth, Battery } from "lucide-react";
import { ElxieRobot } from "@/components/ui/ElxieRobot";
import { useBleConnection, useBleBattery } from "@/context/BleContext";

function BatteryStatus({ label, pct }: { label: string; pct?: number | null }) {
  const value = typeof pct === "number" && Number.isFinite(pct) ? Math.round(Math.max(0, Math.min(100, pct))) : null;
  return <span className="elxie-battery" data-low={value !== null && value < 20 || undefined}>
    <Battery size={15} aria-hidden="true" /><span>{label}: {value === null ? "—" : value + "%"}</span>
  </span>;
}
export default function AppHeader() {
  const { status, deviceInfo, openModal } = useBleConnection();
  const battery = useBleBattery();
  const connected = status === "connected";
  return <header className="elxie-theme elxie-chrome elxie-topbar">
    <div className="elxie-topbar-inner">
      <div className="elxie-topbar-row">
        <Link href="/settings" className="elxie-brand" aria-label="ELXIE settings"><ElxieRobot size={30} /><span>ELXIE</span></Link>
        <button type="button" className="elxie-connect" data-connected={connected || undefined} onClick={openModal} disabled={connected} aria-label={connected ? "Robot connected" : "Connect ELXIE"}>
          <Bluetooth size={17} aria-hidden="true" /><span>{connected ? "Connected" : status === "connecting" ? "Connecting" : "Connect"}</span>
        </button>
        <div className="elxie-account"><UserButton /></div>
      </div>
      <div className="elxie-topbar-detail">
        <span className="elxie-device-name" title={deviceInfo?.name}>{connected ? deviceInfo?.name ?? "ELXIE robot" : "Robot offline"}</span>
        <BatteryStatus label="Bot" pct={connected ? battery.robot : undefined} />
        <BatteryStatus label="RC" pct={connected ? battery.remote : undefined} />
      </div>
    </div>
  </header>;
}
