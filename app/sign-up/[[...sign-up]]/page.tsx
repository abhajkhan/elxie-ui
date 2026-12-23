import { SignUp } from "@clerk/nextjs";
import { AuthScreen, authAppearance } from "@/components/ui/AuthScreen";
import { Button } from "@/components/ui/primitives";
import styles from "@/components/ui/AuthScreen.module.css";

export default function SignUpPage() {
  return <AuthScreen>
    <SignUp appearance={authAppearance} oidcPrompt="select_account" />
    <details className={styles.verificationHelp}>
      <summary>Verification stuck?</summary>
      <p>Try a private window or another browser. If you use a VPN, try a different network.</p>
      <p>Restarting reloads the form. You may need to enter your details again.</p>
      {/* A full document load discards a stalled widget. Clerk owns the next challenge. */}
      <form action="/sign-up" method="get">
        <Button type="submit" variant="outline">Restart sign-up</Button>
      </form>
    </details>
  </AuthScreen>;
}
