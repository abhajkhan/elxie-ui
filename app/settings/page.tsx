"use client";

import { UserButton, useClerk, useUser } from "@clerk/nextjs";
import { Battery, Bluetooth, Cpu, LogOut, Unplug, CircleHelp } from "lucide-react";
import { useBleBattery, useBleConnection } from "@/context/BleContext";
import { clearAllLocalProgress } from "@/lib/progressStore";
import { Button, ButtonLink, Card, SectionHeading, StatusPill } from "@/components/ui/primitives";

function BatteryStatus({ label, pct }: { label: string; pct?: number | null }) {
  const value = typeof pct === "number" && Number.isFinite(pct) ? Math.round(Math.max(0, Math.min(100, pct))) : null;
  return <span className="elxie-battery" data-low={value !== null && value < 20 || undefined}>
    <Battery size={15} aria-hidden="true" /><span>{label}: {value === null ? "—" : value + "%"}</span>
  </span>;
}

export default function SettingsPage() {
  const { user } = useUser();
  const { signOut } = useClerk();
  const { status, deviceInfo, disconnect, openModal } = useBleConnection();
  const battery = useBleBattery();
  const connected = status === "connected";
  const connecting = status === "connecting";
  const email = user?.emailAddresses.find(item => item.id === user.primaryEmailAddressId)?.emailAddress ?? user?.emailAddresses[0]?.emailAddress ?? "No email address";
  return <main className="elxie-page"><div className="elxie-content elxie-stack">
    <div><h1 className="elxie-title">Settings</h1><p className="elxie-caption">Your account and robot.</p></div>
    <Card className="elxie-stack">
      <SectionHeading title="Your account" />
      <div className="elxie-profile-row">
        <UserButton />
        <div className="min-w-0"><p className="font-bold break-words">{user?.fullName ?? user?.username ?? "ELXIE player"}</p><p className="elxie-caption break-all">{email}</p></div>
      </div>
      <Button variant="outline" fullWidth icon={<LogOut />} onClick={() => { clearAllLocalProgress(); void signOut(); }}>Sign out</Button>
    </Card>
    <Card className="elxie-stack">
      <SectionHeading title="Your robot" description="Connect to ELXIE or manage the current connection." />
      <StatusPill tone={connected ? "success" : connecting ? "warning" : "neutral"} icon={<Bluetooth />}>{connected ? "Connected" : connecting ? "Connecting…" : "Not connected"}</StatusPill>
      {connected && <p className="elxie-body break-words">{deviceInfo?.name ?? "ELXIE"} · {deviceInfo?.model ?? "Robot"}</p>}
      {connected && <div className="elxie-row">
        <BatteryStatus label="Robot" pct={battery.robot} />
        <BatteryStatus label="Remote" pct={battery.remote} />
      </div>}
      <Button variant={connected ? "outline" : "secondary"} fullWidth disabled={connecting} icon={connected ? <Unplug /> : <Bluetooth />} onClick={() => { if (connected) disconnect(); else openModal(); }}>{connected ? "Disconnect robot" : connecting ? "Connecting…" : "Connect robot"}</Button>
    </Card>
    <Card className="elxie-stack">
      <SectionHeading title="Robot software" description={deviceInfo?.firmware ? `Installed: ${deviceInfo.firmware}` : "Check or update your robot firmware."} />
      <ButtonLink variant="outline" fullWidth icon={<Cpu />} href="/settings/firmware">Firmware updater</ButtonLink>
    </Card>
    <Card><div className="elxie-row"><CircleHelp size={20} aria-hidden="true" /><p className="elxie-caption">ELXIE robot controller</p></div></Card>
  </div></main>;
}
