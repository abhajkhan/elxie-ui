"use client";

import { usePathname } from "next/navigation";
import { getShellMode } from "@/lib/ui/shellRoutes";
import { useAuth } from "@clerk/nextjs";
import FamilySetup from "./FamilySetup";
import { SettingsAccess } from "./SettingsAccess";
import AppChrome from "./AppChrome";

export default function AppShell({ children }: { children: React.ReactNode }) {
  const { sessionId } = useAuth();
  const path = usePathname();
  if (getShellMode(path) === "standalone" && !path.startsWith("/settings/")) return <>{children}</>;
  return <SettingsAccess key={sessionId}><ShellContent>{children}</ShellContent></SettingsAccess>;
}

function ShellContent({ children }: { children: React.ReactNode }) {
  const { userId } = useAuth();
  const pathname = usePathname();
  if (getShellMode(pathname) === "standalone") return <>{children}</>;

  const home = pathname === "/";
  if (!userId) return home ? null : <AppChrome>{children}</AppChrome>;

  // Keep family and player state across tab changes, but never across sign-ins.
  return (
    <FamilySetup parentId={userId} home={home}>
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
