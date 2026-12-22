// dev-main shim: mirrors @clerk/nextjs/server exports used by API routes.
// On `main`, this file is simply:
//   export { auth, currentUser } from "@clerk/nextjs/server";
import { cookies } from "next/headers";
import { DEV_AUTH_COOKIE_NAME, type ClerkLikeUser } from "./dev/config";
import { getDevSessionFromToken } from "./dev/store";

export async function auth(): Promise<{ userId: string | null; sessionId: string | null }> {
  const cookieStore = await cookies();
  const active = getDevSessionFromToken(cookieStore.get(DEV_AUTH_COOKIE_NAME)?.value);
  return {
    userId: active?.user.id ?? null,
    sessionId: active?.session.id ?? null,
  };
}

export async function currentUser(): Promise<ClerkLikeUser | null> {
  const cookieStore = await cookies();
  const active = getDevSessionFromToken(cookieStore.get(DEV_AUTH_COOKIE_NAME)?.value);
  return active?.user ?? null;
}
