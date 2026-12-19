import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import styles from "./AuthScreen.module.css";

export const authAppearance = {
  variables: {
    colorPrimary: "#172B40",
    colorForeground: "#172B40",
    colorMutedForeground: "#536171",
    colorBackground: "#F7F3EA",
    colorInput: "#FFFFFF",
    fontFamily: "var(--elxie-font-body)",
    borderRadius: "14px",
  },
  elements: {
    rootBox: { width: "100%" },
    cardBox: { width: "100%", boxShadow: "none" },
    card: { padding: "1.25rem 0.625rem", boxShadow: "none" },
    headerTitle: { fontFamily: "var(--elxie-font-display)", fontSize: "1.625rem", fontWeight: 600 },
    headerSubtitle: { fontSize: "1rem" },
    formFieldLabel: { fontSize: "0.875rem", fontWeight: 800 },
    formFieldInput: { minHeight: "3rem", fontSize: "1rem", border: "1.5px solid #E6DFD0" },
    socialButtonsBlockButton: { minHeight: "3rem", background: "white" },
    formButtonPrimary: { minHeight: "3rem", fontSize: "1rem", fontWeight: 800 },
    footer: { background: "transparent", paddingInline: 0 },
    footerActionLink: { color: "#276D65", fontWeight: 800 },
  },
};

export function AuthScreen({ children }: { children: ReactNode }) {
  return (
    <main className={`elxie-theme ${styles.screen}`}>
      <div className={styles.form}>
        <Link className={styles.back} href="/welcome">
          <ArrowLeft size={20} aria-hidden="true" /> Back
        </Link>
        {children}
      </div>
    </main>
  );
}
