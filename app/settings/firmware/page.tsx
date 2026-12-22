"use client";

import { useSyncExternalStore } from "react";
import Link from "next/link";
import { ArrowLeft, Monitor, Usb } from "lucide-react";
import { ButtonLink, Card } from "@/components/ui/primitives";

const FIRMWARE_UPDATER_URL = "https://asnasb.github.io/elxie-web-flasher/";
const subscribeDeviceType = () => () => {};
const getServerDeviceType = () => "checking" as const;
const getDeviceType = () =>
  /Android|iPhone|iPod|iPad|Mobile|Windows Phone|IEMobile/i.test(navigator.userAgent)
    ? "mobile" as const : "desktop" as const;

export default function FirmwarePage() {
  const deviceType = useSyncExternalStore(subscribeDeviceType, getDeviceType, getServerDeviceType);

  if (deviceType === "checking") {
    return <main className="elxie-theme elxie-screen elxie-auth"><p role="status">Checking firmware updater compatibility…</p></main>;
  }

  if (deviceType === "mobile") {
    return (
      <main className="elxie-theme elxie-screen elxie-auth">
        <div className="elxie-content"><Card className="elxie-stack">
          <span className="elxie-auth-icon"><Monitor size={27} aria-hidden="true" /></span>
          <h1 className="elxie-title">Use a computer to update firmware</h1>
          <p>Firmware updates require a USB connection. Ask a grown-up to open the firmware updater on a desktop computer and connect your robot.</p>
          <p className="elxie-row elxie-caption"><Usb size={18} aria-hidden="true" />USB connection required</p>
          <ButtonLink fullWidth href="/settings" icon={<ArrowLeft />}>Return to the app</ButtonLink>
        </Card></div>
      </main>
    );
  }

  return (
    <main className="elxie-theme fixed inset-0 z-[60] bg-background">
      <iframe
        src={FIRMWARE_UPDATER_URL}
        title="Elxie firmware updater"
        className="absolute inset-0 h-full w-full border-0 bg-white"
        allow="serial; usb"
      />
      <Link
        href="/settings"
        className="absolute left-4 top-4 z-10 inline-flex items-center gap-2 rounded-xl border border-white/15 bg-black/75 px-3 py-2 text-sm font-semibold text-white shadow-lg backdrop-blur transition hover:bg-black/90"
      >
        <ArrowLeft size={17} />
        Return to app
      </Link>
    </main>
  );
}
