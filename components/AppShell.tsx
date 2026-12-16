"use client";

import { usePathname } from "next/navigation";
import { getShellMode } from "@/lib/ui/shellRoutes";
import { useAuth } from "@clerk/nextjs";
import FamilySetup from "./FamilySetup";
import AppChrome from "./AppChrome";

export default function AppShell({ children }: { children: React.ReactNode }) {
  const { sessionId, userId } = useAuth();
  const pathname = usePathname();
  if (getShellMode(pathname) === "standalone") return <>{children}</>;

  const home = pathname === "/";
  if (!userId) return home ? null : <AppChrome>{children}</AppChrome>;

  // Keep family and player state across tab changes, but never across sign-ins.
  return (
    <FamilySetup key={sessionId} parentId={userId} home={home}>
      {profile => (
        <AppChrome>
          {home ? (
            <main className="elxie-page">
              <div className="elxie-content elxie-stack">
                {profile}
                {children}
              </div>
            </main>
          ) : children}
        </AppChrome>
      )}
    </FamilySetup>
  );
}
