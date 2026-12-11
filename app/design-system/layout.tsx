import { Fredoka, Nunito } from "next/font/google";
import type { ReactNode } from "react";

const display = Fredoka({ subsets: ["latin"], variable: "--font-elxie-display", display: "swap" });
const body = Nunito({ subsets: ["latin"], variable: "--font-elxie-body", display: "swap" });

// Fonts are loaded only for this preview during the incremental migration.
export default function DesignSystemLayout({ children }: { children: ReactNode }) {
  return <div className={display.variable + " " + body.variable}>{children}</div>;
}
