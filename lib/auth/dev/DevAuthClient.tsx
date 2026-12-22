"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type {
  AuthActionResult,
  AuthSessionPayload,
  ClerkLikeSession,
  ClerkLikeUser,
  DevSignInInput,
  DevSignUpInput,
} from "./config";
import { DevAuthForm } from "./DevAuthForm";

export interface ClerkProviderProps {
  children: ReactNode;
  localization?: unknown;
}

export interface AuthFormWrapperProps {
  appearance?: unknown;
}

type SessionResponse = {
  user: ClerkLikeUser | null;
  session: AuthSessionPayload | null;
  error?: string;
};

type DevAuthInternalValue = {
  isLoaded: boolean;
  user: ClerkLikeUser | null;
  session: ClerkLikeSession | null;
  signIn: (input: DevSignInInput) => Promise<AuthActionResult>;
  signUp: (input: DevSignUpInput) => Promise<AuthActionResult>;
  signOut: (options?: { sessionId?: string; redirectUrl?: string }) => Promise<void>;
};

const LOGIN_SESSION_KEY = "elxie_login:" + process.env.NEXT_PUBLIC_ELXIE_BUILD;

const DevAuthContext = createContext<DevAuthInternalValue | null>(null);

function useDevContext(): DevAuthInternalValue {
  const value = useContext(DevAuthContext);
  if (!value) throw new Error("Auth hooks must be used inside ClerkProvider.");
  return value;
}

function toSession(payload: AuthSessionPayload | null): ClerkLikeSession | null {
  if (!payload) return null;
  const createdAt = new Date(payload.createdAt);
  if (Number.isNaN(createdAt.getTime())) return null;
  return { id: payload.id, createdAt };
}

function getInitials(label: string) {
  const parts = label.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "E";
  return parts.slice(0, 2).map(part => part[0]?.toUpperCase() ?? "").join("");
}

async function readSessionJson(response: Response): Promise<SessionResponse> {
  return (await response.json().catch(() => ({ user: null, session: null }))) as SessionResponse;
}

function syncLoginMarkerForPersistentSession(sessionId: string) {
  try {
    const existing = window.sessionStorage.getItem(LOGIN_SESSION_KEY);
    // Leave pending login markers alone so LoginSession triggers the one-time greeting.
    if (existing?.startsWith("pending:")) return;
    window.sessionStorage.setItem(LOGIN_SESSION_KEY, sessionId);
  } catch {
    // Ignore storage errors inside dev shim.
  }
}

function ensurePendingLoginMarker() {
  try {
    const existing = window.sessionStorage.getItem(LOGIN_SESSION_KEY);
    if (!existing?.startsWith("pending:")) {
      window.sessionStorage.setItem(LOGIN_SESSION_KEY, "pending:" + Date.now());
    }
  } catch {
    // Ignore storage errors inside dev shim.
  }
}

function clearLoginMarker() {
  try {
    window.sessionStorage.removeItem(LOGIN_SESSION_KEY);
  } catch {
    // Ignore storage errors inside dev shim.
  }
}

export function ClerkProvider({ children }: ClerkProviderProps) {
  const [isLoaded, setIsLoaded] = useState(false);
  const [user, setUser] = useState<ClerkLikeUser | null>(null);
  const [session, setSession] = useState<ClerkLikeSession | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/dev-auth/session", { cache: "no-store", signal: controller.signal })
      .then(async response => {
        if (!response.ok) return { user: null, session: null };
        return readSessionJson(response);
      })
      .then(data => {
        if (controller.signal.aborted) return;
        const nextSession = toSession(data.session ?? null);
        if (data.user && nextSession) {
          syncLoginMarkerForPersistentSession(nextSession.id);
          setUser(data.user);
          setSession(nextSession);
        } else {
          setUser(null);
          setSession(null);
        }
      })
      .catch(() => {
        if (controller.signal.aborted) return;
        setUser(null);
        setSession(null);
      })
      .finally(() => {
        if (!controller.signal.aborted) setIsLoaded(true);
      });
    return () => controller.abort();
  }, []);

  const authenticate = useCallback(
    async (endpoint: string, input: DevSignInInput | DevSignUpInput): Promise<AuthActionResult> => {
      try {
        const response = await fetch(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(input),
        });
        const data = await readSessionJson(response);
        if (!response.ok || !data.user || !data.session) {
          return { ok: false, error: data.error ?? "Authentication failed. Please try again." };
        }
        const nextSession = toSession(data.session);
        if (!nextSession) {
          return { ok: false, error: "Received an invalid test session." };
        }
        ensurePendingLoginMarker();
        setUser(data.user);
        setSession(nextSession);
        setIsLoaded(true);
        return { ok: true };
      } catch {
        return { ok: false, error: "Could not reach the local dev server. Try again." };
      }
    },
    [],
  );

  const signIn = useCallback(
    (input: DevSignInInput) => authenticate("/api/dev-auth/sign-in", input),
    [authenticate],
  );

  const signUp = useCallback(
    (input: DevSignUpInput) => authenticate("/api/dev-auth/sign-up", input),
    [authenticate],
  );

  const signOut = useCallback(async (options?: { sessionId?: string; redirectUrl?: string }) => {
    try {
      await fetch("/api/dev-auth/sign-out", { method: "POST" });
    } finally {
      clearLoginMarker();
      setUser(null);
      setSession(null);
      window.location.assign(options?.redirectUrl ?? "/welcome");
    }
  }, []);

  const value = useMemo<DevAuthInternalValue>(
    () => ({ isLoaded, user, session, signIn, signUp, signOut }),
    [isLoaded, user, session, signIn, signUp, signOut],
  );

  return <DevAuthContext.Provider value={value}>{children}</DevAuthContext.Provider>;
}

export function useAuth() {
  const { isLoaded, user, session } = useDevContext();
  return {
    isLoaded,
    isSignedIn: Boolean(user && session),
    userId: user?.id ?? null,
    sessionId: session?.id ?? null,
  };
}

export function useUser() {
  const { isLoaded, user, session } = useDevContext();
  return {
    isLoaded,
    isSignedIn: Boolean(user && session),
    user,
  };
}

export function useSession() {
  const { isLoaded, session } = useDevContext();
  return {
    isLoaded,
    isSignedIn: Boolean(session),
    session,
  };
}

export function useClerk() {
  const { signOut } = useDevContext();
  return { signOut };
}

export function useDevAuthActions() {
  const { signIn, signUp } = useDevContext();
  return { signIn, signUp };
}

export function SignIn({ appearance }: AuthFormWrapperProps) {
  void appearance;
  return <DevAuthForm mode="sign-in" />;
}

export function SignUp({ appearance }: AuthFormWrapperProps) {
  void appearance;
  return <DevAuthForm mode="sign-up" />;
}

export function UserButton() {
  const { user } = useDevContext();
  const label = user?.fullName ?? user?.username ?? user?.emailAddresses[0]?.emailAddress ?? "E";
  return (
    <div
      title="Local dev test account"
      aria-label="Local dev test account"
      style={{
        width: "2.25rem",
        height: "2.25rem",
        borderRadius: "999px",
        display: "grid",
        placeItems: "center",
        flex: "none",
        background: "var(--elxie-teal-soft)",
        color: "var(--elxie-action)",
        border: "1.5px solid var(--elxie-teal)",
        fontWeight: 800,
        fontSize: "0.875rem",
      }}
    >
      {getInitials(label)}
    </div>
  );
}
