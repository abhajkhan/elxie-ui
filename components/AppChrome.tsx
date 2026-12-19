"use client";
import { useAuth } from "@clerk/nextjs";
import { usePathname } from "next/navigation";
import BluetoothConnectionGate from "@/components/BluetoothConnectionGate";
import BottomNav from "@/components/BottomNav";

export default function AppChrome({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { isSignedIn } = useAuth();
  const lightPage = ["/", "/settings", "/rc-mode", "/adventure", "/journal", "/programs", "/playground"].includes(pathname)
    || pathname.startsWith("/adventure/");
  return <div className={lightPage ? "elxie-app-shell elxie-theme" : "elxie-app-shell"}>
    <div className="elxie-app-content">{children}</div>
    {isSignedIn && <><BottomNav /><BluetoothConnectionGate /></>}
  </div>;
}
