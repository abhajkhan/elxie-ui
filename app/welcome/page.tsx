import Image from "next/image";
import Link from "next/link";
import styles from "@/components/ui/AuthScreen.module.css";

export default function WelcomePage() {
  return (
    <main className={`elxie-theme ${styles.screen}`}>
      <div className={styles.welcome}>
        <div className={styles.wordmark} aria-hidden="true">ELX<span>I</span>E</div>
        <Image loading="eager" className={styles.robot} src="/brand/elxie-happy.svg" alt="" width={260} height={195} unoptimized />
        <h1>Welcome to the world of ELXIE.</h1>
        <nav aria-label="Parent account" className={styles.actions}>
          <Link href="/sign-up">Create a parent account</Link>
          <Link href="/sign-in">I already have an account</Link>
        </nav>
      </div>
    </main>
  );
}
