// dev-main shim: mirrors @clerk/nextjs/server middleware exports used by proxy.ts.
// On `main`, this file is simply:
//   export { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";
import { NextResponse, type NextRequest } from "next/server";
import { DEV_AUTH_COOKIE_NAME } from "./dev/config";
import { getDevSessionFromToken } from "./dev/store";

type MiddlewareAuth = {
  (): Promise<{ userId: string | null; sessionId: string | null }>;
  protect: () => Promise<{ userId: string; sessionId: string }>;
};

class ProtectAbort {
  response: NextResponse;
  constructor(response: NextResponse) {
    this.response = response;
  }
}

export function createRouteMatcher(patterns: string[]) {
  const matchers = patterns.map(pattern => new RegExp(`^${pattern}$`));
  return (req: NextRequest) => matchers.some(matcher => matcher.test(req.nextUrl.pathname));
}

function isDevAuthApi(path: string) {
  return path === "/api/dev-auth" || path.startsWith("/api/dev-auth/");
}

function isAuthForm(path: string) {
  return path === "/sign-in" || path.startsWith("/sign-in/") || path === "/sign-up" || path.startsWith("/sign-up/");
}

export function clerkMiddleware(
  handler: (auth: MiddlewareAuth, req: NextRequest) => Promise<NextResponse | Response | void>,
) {
  return async function proxy(req: NextRequest) {
    const path = req.nextUrl.pathname;
    if (isDevAuthApi(path)) return NextResponse.next();

    const active = getDevSessionFromToken(req.cookies.get(DEV_AUTH_COOKIE_NAME)?.value);
    const userId = active?.user.id ?? null;
    const sessionId = active?.session.id ?? null;

    if (userId && isAuthForm(path)) {
      const destination = req.nextUrl.clone();
      destination.pathname = "/";
      return NextResponse.redirect(destination);
    }

    const auth = (async () => ({ userId, sessionId })) as MiddlewareAuth;
    auth.protect = async () => {
      if (userId && sessionId) return { userId, sessionId };
      if (path.startsWith("/api/") || path.startsWith("/trpc/")) {
        throw new ProtectAbort(NextResponse.json({ error: "Unauthorized" }, { status: 401 }));
      }
      const destination = req.nextUrl.clone();
      destination.pathname = "/welcome";
      throw new ProtectAbort(NextResponse.redirect(destination));
    };

    try {
      const result = await handler(auth, req);
      return result ?? NextResponse.next();
    } catch (error) {
      if (error instanceof ProtectAbort) return error.response;
      throw error;
    }
  };
}
