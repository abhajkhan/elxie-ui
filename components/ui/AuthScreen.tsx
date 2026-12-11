import type { ReactNode } from "react";
import { Bot } from "lucide-react";

export const authAppearance = {
  elements: {
    rootBox: "w-full max-w-sm",
    cardBox: "w-full max-w-sm shadow-none",
    card: "w-full rounded-3xl border border-[#E6DFD0] bg-white shadow-none",
    headerTitle: "text-[#172B40] font-bold",
    headerSubtitle: "text-[#536171]",
    socialButtonsBlockButton: "min-h-12 rounded-xl border-[#817B70] bg-white text-[#172B40]",
    formButtonPrimary: "min-h-12 rounded-xl bg-[#172B40] text-white font-bold hover:bg-[#276D65]",
    footerActionLink: "text-[#276D65] underline",
    formFieldInput: "min-h-12 rounded-xl border-[#817B70] bg-white text-[#172B40]",
    identityPreviewText: "text-[#172B40]",
    identityPreviewEditButtonIcon: "text-[#276D65]",
  },
};

export function AuthScreen({ description, children }: { description: string; children: ReactNode }) {
  return <main className="elxie-theme elxie-screen elxie-auth">
    <div className="elxie-content elxie-stack">
      <div className="elxie-auth-heading"><span className="elxie-auth-icon"><Bot size={30} aria-hidden="true" /></span><h1 className="elxie-title">ELXIE</h1><p className="elxie-caption">{description}</p></div>
      <div className="elxie-auth-form">{children}</div>
    </div>
  </main>;
}
