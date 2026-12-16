"use client";

import { SignUp, useAuth, useClerk } from "@clerk/nextjs";
import { useState } from "react";
import { usePathname } from "next/navigation";
import { AuthScreen, authAppearance } from "@/components/ui/AuthScreen";
import { Button, ButtonLink } from "@/components/ui/primitives";
import { clearAllLocalProgress } from "@/lib/progressStore";

function ParentRegistration({ signedIn }: { signedIn: boolean }) {
  const { signOut } = useClerk();
  // Keep Clerk mounted when verification creates a session during signup.
  const pathname = usePathname();
  const [existingSession] = useState(signedIn && pathname === "/sign-up");
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  if (!existingSession || !signedIn) return <SignUp appearance={authAppearance} />;

  async function switchAccount() {
    setBusy(true);
    setFailed(false);
    try {
      await signOut({ redirectUrl: "/sign-up" });
      clearAllLocalProgress();
    } catch {
      setFailed(true);
      setBusy(false);
    }
  }

  return (
    <div className="elxie-stack">
      <h1 className="elxie-title">You’re already signed in</h1>
      <p>Sign out to create a separate parent account. You can add a second child from Home.</p>
      <Button disabled={busy} onClick={switchAccount}>
        {busy ? "Signing out…" : "Sign out and create a parent account"}
      </Button>
      <ButtonLink href="/" variant="outline">Continue to Home</ButtonLink>
      {failed && <p role="alert">Couldn’t sign out. Please try again.</p>}
    </div>
  );
}

export default function SignUpPage() {
  const { isLoaded, isSignedIn } = useAuth();
  return (
    <AuthScreen>
      {!isLoaded ? <p role="status">Checking your account…</p> :
        <ParentRegistration signedIn={isSignedIn} />}
    </AuthScreen>
  );
}
