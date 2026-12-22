import { NextResponse } from "next/server";
import { DEV_AUTH_COOKIE_NAME, isDevAuthEnabled } from "@/lib/auth/dev/config";
import {
  authenticateDevUser,
  createDevSessionToken,
  getDevSessionCookieOptions,
} from "@/lib/auth/dev/store";
import { parseSignInInput } from "@/lib/auth/dev/validation";

export async function POST(request: Request) {
  if (!isDevAuthEnabled()) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const body = await request.json().catch(() => null);
  const parsed = parseSignInInput(body);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }

  try {
    const user = authenticateDevUser(parsed.data);
    if (!user) {
      return NextResponse.json(
        { error: "Incorrect email or password. Create a test account if you don’t have one yet." },
        { status: 401 },
      );
    }
    const { token, session } = createDevSessionToken(user.id);
    const response = NextResponse.json(
      { user, session },
      { headers: { "Cache-Control": "private, no-store" } },
    );
    response.cookies.set(DEV_AUTH_COOKIE_NAME, token, getDevSessionCookieOptions());
    return response;
  } catch (error) {
    console.error("[DEV AUTH SIGN-IN ERROR]", error);
    return NextResponse.json({ error: "Could not log in to test account." }, { status: 500 });
  }
}
