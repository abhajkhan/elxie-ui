export function isLoginForm(pathname: string) {
  return /^\/sign-(in|up)(\/|$)/.test(pathname);
}

// Clerk authenticates requests and keeps the session (browser and installed PWA) until the parent signs out
// or Clerk expires it. This marker only lets a form that was opened signed out recognise the session it
// created, so the greeting plays once; it never rejects a restored session.
export function loginAction(
  marker: string | null,
  session: { id: string; createdAt: Date } | null,
  pathname: string,
  now: number,
) {
  const form = isLoginForm(pathname);
  if (!session) return form ? "begin" : "clear";

  // Verification and social login can reload the document before returning home.
  // A session created after a form opened signed out is a new login.
  if (marker?.startsWith("pending:")) {
    const started = Number(marker.slice(8));
    if (now - started < 30 * 60_000 && session.createdAt.getTime() >= started - 5_000) {
      return form ? "finish" : "accept";
    }
  }
  // Opening signup always starts a fresh account; everything else keeps the signed-in parent.
  return pathname === "/sign-up" ? "signOut" : "resume";
}
