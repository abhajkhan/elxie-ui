"use client";
import { useAuth } from "@clerk/nextjs";
import { usePathname } from "next/navigation";
import BluetoothConnectionGate from "@/components/BluetoothConnectionGate";
import BottomNav from "@/components/BottomNav";

export default function AppChrome({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { isSignedIn } = useAuth();
  const liveGame = /^\/playground\/[^/]+\/challenges\/[^/]+\/?$/.test(pathname);
  const lightPage = ["/", "/settings", "/rc-mode", "/adventure", "/journal", "/programs"].includes(pathname) || (pathname.startsWith("/playground") && !liveGame);
  const plainCanvas = pathname === "/adventure";
  return <div className={lightPage ? "elxie-app-shell elxie-theme" : liveGame ? "elxie-app-shell elxie-arena-shell" : "elxie-app-shell"} data-canvas={plainCanvas ? "plain" : undefined}>
    <div className="elxie-app-content">{children}</div>
    {isSignedIn && <><BottomNav /><BluetoothConnectionGate /></>}
  </div>;
}
