"use client";
import { useAppAuth } from "@/lib/ui/useAppAuth";
import { usePathname } from "next/navigation";
import BluetoothConnectionGate from "@/features/bluetooth/BluetoothConnectionGate";
import BottomNav from "@/components/BottomNav";
import { ReturnControlPrompt } from "./ride/ControlPrompt";

export default function AppChrome({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { isSignedIn } = useAppAuth();
  const lightPage = ["/", "/settings", "/rc-mode", "/adventure", "/journal", "/programs", "/playground"].includes(pathname)
    || pathname.startsWith("/adventure/");
  return <div className={lightPage ? "elxie-app-shell elxie-theme" : "elxie-app-shell"}>
    <div className="elxie-app-content">{children}</div>
    {isSignedIn && <><ReturnControlPrompt onRidePage={pathname === "/rc-mode"} /><BottomNav /><BluetoothConnectionGate /></>}
  </div>;
}
