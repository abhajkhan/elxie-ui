import type { Metadata, Viewport } from "next";
import { Fredoka, Nunito } from "next/font/google";
import { ClerkProvider } from "@clerk/nextjs";
import "./globals.css";
import "../styles/elxie-design.css";
import "../styles/mobile-shell.css";
import "../styles/core-screens.css";
import "../styles/star-cursor.css";
import { BleProvider } from "@/context/BleContext";
import LoginSession from "@/features/auth-family/LoginSession";
import AppShell from "@/components/AppShell";
import UserSync from "@/features/auth-family/UserSync";
import ServiceWorkerRegister from "@/components/ServiceWorkerRegister";
import StarTrail from "@/components/StarTrail";
import { MissionLauncher } from "@/components/missions/MissionLauncher";

const display = Fredoka({ subsets: ["latin"], variable: "--font-elxie-display", display: "swap" });
const bodyFont = Nunito({ subsets: ["latin"], variable: "--font-elxie-body", display: "swap" });

export const viewport: Viewport = {
  themeColor: "#F7F3EA",
  width: "device-width",
  initialScale: 1,
  // Draw edge to edge on notched iPhones so env(safe-area-inset-*) is non-zero
  // and fixed bars can pad themselves clear of the home indicator / toolbar.
  viewportFit: "cover",
};

export const metadata: Metadata = {
  title: "ELXIE",
  description: "ELXIE Robot Controller",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "ELXIE",
  },
  icons: {
    icon: [{ url: "/favicon.ico", sizes: "16x16 32x32", type: "image/x-icon" }, { url: "/brand/elxie-favicon-32.png", sizes: "32x32", type: "image/png" }],
    apple: "/brand/elxie-apple.png",
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      className={`${display.variable} ${bodyFont.variable} h-full antialiased`}
    >
      <body className="elxie-theme min-h-full flex flex-col bg-background text-foreground">
        <ClerkProvider localization={{
          signIn: { start: { title: "Log in", subtitle: "Welcome back to ELXIE.", actionLink: "Create a parent account" } },
          signUp: { start: { title: "Create a parent account", subtitle: "Use your details. Your children won’t need a login.", actionLink: "Log in" } },
        }}>
          <LoginSession>
            <UserSync />
            <BleProvider>
              <AppShell>{children}</AppShell>
              <MissionLauncher />
            </BleProvider>
          </LoginSession>
        </ClerkProvider>
        <ServiceWorkerRegister />
        <StarTrail />
      </body>
    </html>
  );
}

