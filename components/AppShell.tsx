"use client";

import { usePathname } from "next/navigation";
import { getShellMode } from "@/lib/ui/shellRoutes";
import { useAppAuth } from "@/lib/ui/useAppAuth";
import FamilySetup from "@/features/auth-family/FamilySetup";
import { SettingsAccess } from "./SettingsAccess";
import dynamic from "next/dynamic";
import { DeveloperLauncher } from "@/features/controls/DeveloperSlots";
import RobotCard from "./home/RobotCard";
import layout from "./home/HomeLayout.module.css";
import AppChrome from "./AppChrome";

const DeveloperTools = process.env.NODE_ENV === "development"
  ? dynamic(() => import("@/features/controls/DeveloperControls").then(module => module.DeveloperTools))
  : null;

export default function AppShell({ children }: { children: React.ReactNode }) {
  const { sessionId } = useAppAuth();
  const path = usePathname();
  if (getShellMode(path) === "standalone" && !path.startsWith("/settings/")) return <>{children}</>;
  const content = <SettingsAccess key={sessionId}><ShellContent>{children}</ShellContent></SettingsAccess>;
  return DeveloperTools && sessionId
    ? <DeveloperTools key={sessionId}>{content}</DeveloperTools>
    : content;
}

function ShellContent({ children }: { children: React.ReactNode }) {
  const { userId } = useAppAuth();
  const pathname = usePathname();
  if (getShellMode(pathname) === "standalone") return <>{children}</>;

  const home = pathname === "/";
  if (!userId) return home ? null : <AppChrome>{children}</AppChrome>;

  // Keep family and player state across tab changes, but never across sign-ins.
  return (
    <FamilySetup parentId={userId} home={home}>
      {(profile, messages) => (
        <AppChrome>
          {home ? (
            <main className={`elxie-sky-bg ${layout.home}`}>
              <RobotCard messages={messages}>{profile}</RobotCard>
              <div className={`elxie-page ${layout.activities}`}>
                <div className={`elxie-content ${layout.content}`}>{children}</div>
              </div>
            </main>
          ) : children}
          {process.env.NODE_ENV === "development" && <DeveloperLauncher />}
        </AppChrome>
      )}
    </FamilySetup>
  );
}
