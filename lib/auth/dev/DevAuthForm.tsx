"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Eye, EyeOff, FlaskConical } from "lucide-react";
import { Button, Card, StatusPill } from "@/components/ui/primitives";
import { useDevAuthActions } from "./DevAuthClient";
import styles from "./DevAuthForm.module.css";

export interface DevAuthFormProps {
  mode: "sign-in" | "sign-up";
}

const COPY = {
  "sign-in": {
    title: "Log in",
    subtitle: "Use a local test account. No Clerk usage, Google sign-in, or real Gmail needed.",
    submit: "Log in",
    submitting: "Logging in…",
    footerPrompt: "No test account yet?",
    footerLink: "Create a parent account",
    footerHref: "/sign-up",
    passwordAutocomplete: "current-password",
  },
  "sign-up": {
    title: "Create a parent account",
    subtitle: "Create a local test account for development. No Clerk quota or email verification used.",
    submit: "Create test account",
    submitting: "Creating account…",
    footerPrompt: "Already have a test account?",
    footerLink: "Log in",
    footerHref: "/sign-in",
    passwordAutocomplete: "new-password",
  },
} as const;

export function DevAuthForm({ mode }: DevAuthFormProps) {
  const { signIn, signUp } = useDevAuthActions();
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const isSignUp = mode === "sign-up";
  const copy = COPY[mode];

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;
    setError("");
    setSubmitting(true);

    const result = isSignUp
      ? await signUp({ name, email, password })
      : await signIn({ email, password });

    if (!result.ok) {
      setError(result.error);
      setSubmitting(false);
      return;
    }

    router.replace("/");
    router.refresh();
  }

  return (
    <Card className={styles.card}>
      <div className={styles.header}>
        <StatusPill tone="warning" icon={<FlaskConical />}>
          Development / Testing Auth
        </StatusPill>
        <h1 className={styles.title}>{copy.title}</h1>
        <p className="elxie-caption">{copy.subtitle}</p>
      </div>

      <form className={styles.form} onSubmit={event => { void handleSubmit(event); }} noValidate>
        {isSignUp && (
          <div className={styles.field}>
            <label className={styles.label} htmlFor="dev-auth-name">
              Parent name (optional)
            </label>
            <input
              id="dev-auth-name"
              name="name"
              type="text"
              autoComplete="name"
              maxLength={80}
              placeholder="Test Parent"
              className={styles.input}
              disabled={submitting}
              value={name}
              onChange={event => setName(event.target.value)}
            />
          </div>
        )}

        <div className={styles.field}>
          <label className={styles.label} htmlFor="dev-auth-email">
            Email
          </label>
          <input
            id="dev-auth-email"
            name="email"
            type="email"
            required
            autoComplete="email"
            placeholder="parent@test.local"
            className={styles.input}
            disabled={submitting}
            value={email}
            onChange={event => setEmail(event.target.value)}
          />
        </div>

        <div className={styles.field}>
          <label className={styles.label} htmlFor="dev-auth-password">
            Password
          </label>
          <div className={styles.passwordWrap}>
            <input
              id="dev-auth-password"
              name="password"
              type={showPassword ? "text" : "password"}
              required
              minLength={isSignUp ? 6 : 1}
              maxLength={128}
              autoComplete={copy.passwordAutocomplete}
              placeholder={isSignUp ? "At least 6 characters" : "Enter your password"}
              className={`${styles.input} ${styles.passwordInput}`}
              disabled={submitting}
              value={password}
              onChange={event => setPassword(event.target.value)}
            />
            <button
              type="button"
              className={styles.toggle}
              aria-label={showPassword ? "Hide password" : "Show password"}
              onClick={() => setShowPassword(visible => !visible)}
            >
              {showPassword ? <EyeOff size={20} aria-hidden="true" /> : <Eye size={20} aria-hidden="true" />}
            </button>
          </div>
        </div>

        {error && (
          <p className={styles.error} role="alert">
            {error}
          </p>
        )}

        <Button type="submit" fullWidth disabled={submitting}>
          {submitting ? copy.submitting : copy.submit}
        </Button>
      </form>

      <p className={styles.footer}>
        <span>{copy.footerPrompt}</span>
        <Link className={styles.switchLink} href={copy.footerHref}>
          {copy.footerLink}
        </Link>
      </p>
    </Card>
  );
}
