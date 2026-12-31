"use client";

import { useClerk, useSession } from "@clerk/nextjs";
import { redirect, usePathname } from "next/navigation";
import { createContext, useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { testLoginEnabled } from "@/lib/domain/testLogin";
import { isLoginForm, loginAction } from "@/lib/ui/loginSession";
import { Button } from "@/components/ui/primitives";
import LoginGreeting from "./LoginGreeting";

export const LoginGreetingActive = createContext(false);

const key = "elxie_login";

export default function LoginSession({ children }: { children: ReactNode }) {
  const { isLoaded, session } = useSession();
  const { signOut } = useClerk();
  const path = usePathname();
  const [approved, setApproved] = useState<string>();
  const [greetingSession, setGreetingSession] = useState<string>();
  const dismissGreeting = useCallback(() => setGreetingSession(undefined), []);
  const form = isLoginForm(path);
  const [failed, setFailed] = useState(false);
  const signingOut = useRef<string | null>(null);

  useEffect(() => {
    if (!isLoaded) return;
    async function check() {
      const now = Date.now();
      const action = loginAction(localStorage.getItem(key), session ?? null, path, now);
      if (action === "signOut" && session) {
        if (signingOut.current === session.id) return;
        signingOut.current = session.id;
        localStorage.removeItem(key);
        const redirectUrl = ["/sign-in", "/sign-up"].includes(path) ? path : "/welcome";
        await signOut({ sessionId: session.id, redirectUrl });
        return;
      }
      signingOut.current = null;
      if (action === "begin") localStorage.setItem(key, "pending:" + now);
      if (action === "clear") localStorage.removeItem(key);
      if (action === "resume" && session) localStorage.setItem(key, session.id);
      if (action === "accept" && session) {
        localStorage.setItem(key, session.id);
        setGreetingSession(session.id);
      }
      setApproved(form ? "form" : session?.id ?? "welcome");
    }
    void check().catch(() => setFailed(true));
  }, [isLoaded, session, path, form, signOut]);

  if (failed) return <main className="elxie-theme elxie-screen">
    <p role="alert">Couldn’t start a fresh login. Check your connection and allow browser storage.</p>
    <Button onClick={() => window.location.reload()}>Try again</Button>
  </main>;

  // Keep Clerk mounted while verification completes and redirects.
  if (form && approved === "form") return children;
  if (!form && isLoaded && session && approved === session.id) {
    const greetingActive = greetingSession === session.id;
    return <LoginGreetingActive.Provider value={greetingActive}>
      {children}
      {greetingActive && <LoginGreeting key={session.id} onDismiss={dismissGreeting} />}
    </LoginGreetingActive.Provider>;
  }
  if (isLoaded && !session && approved === "welcome" && !form) {
    if (path !== "/welcome" && !testLoginEnabled) redirect("/welcome");
    return children;
  }
  return <main className="elxie-theme elxie-screen"><p role="status">Checking your account…</p></main>;
}
