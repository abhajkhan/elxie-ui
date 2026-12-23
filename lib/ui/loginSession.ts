export function isLoginForm(pathname: string) {
  return /^\/sign-(in|up)(\/|$)/.test(pathname);
}

// Clerk authenticates requests. This marker (kept in localStorage so it survives a browser restart) only controls whether this browser
// should resume that Clerk session or ask the parent to log in again.
export function loginAction(
  marker: string | null,
  session: { id: string; createdAt: Date } | null,
  pathname: string,
  now: number,
) {
  const form = isLoginForm(pathname);
  if (!session) return form ? "begin" : "clear";
  if (marker === session.id) return pathname === "/sign-up" ? "signOut" : "resume";

  // Verification and social login can reload the document before returning
  // home. Accept a newly created session only after a form opened signed out.
  if (marker?.startsWith("pending:")) {
    const started = Number(marker.slice(8));
    if (now - started < 30 * 60_000 && session.createdAt.getTime() >= started - 5_000) {
      return form ? "finish" : "accept";
    }
  }
  return "signOut";
}
