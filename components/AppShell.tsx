"use client";
import { useAuth } from "@clerk/nextjs";
import { usePathname } from "next/navigation";
import AppHeader from "@/components/AppHeader";
import BluetoothConnectionGate from "@/components/BluetoothConnectionGate";
import BottomNav from "@/components/BottomNav";
import { getShellMode } from "@/lib/ui/shellRoutes";

export default function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { isSignedIn } = useAuth();
  const mode = getShellMode(pathname);
  if (mode === "standalone") return <>{children}</>;
  const liveGame = /^\/playground\/[^/]+\/challenges\/[^/]+\/?$/.test(pathname);
  const lightPage = pathname === "/" || pathname === "/settings" || pathname === "/rc-mode" || (pathname.startsWith("/playground") && !liveGame);
  return <div className={lightPage ? "elxie-app-shell elxie-theme" : liveGame ? "elxie-app-shell elxie-arena-shell" : "elxie-app-shell"}>
    {isSignedIn && mode === "root" && <AppHeader />}
    <div className="elxie-app-content">{children}</div>
    {isSignedIn && <><BottomNav /><BluetoothConnectionGate /></>}
  </div>;
}
