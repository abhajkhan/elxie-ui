import { NextResponse } from "next/server";
import { DEV_AUTH_COOKIE_NAME, isDevAuthEnabled } from "@/lib/auth/dev/config";
import {
  createDevSessionToken,
  createDevUser,
  DevAuthStoreError,
  getDevSessionCookieOptions,
} from "@/lib/auth/dev/store";
import { parseSignUpInput } from "@/lib/auth/dev/validation";

export async function POST(request: Request) {
  if (!isDevAuthEnabled()) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const body = await request.json().catch(() => null);
  const parsed = parseSignUpInput(body);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }

  try {
    const user = createDevUser(parsed.data);
    const { token, session } = createDevSessionToken(user.id);
    const response = NextResponse.json(
      { user, session },
      { status: 201, headers: { "Cache-Control": "private, no-store" } },
    );
    response.cookies.set(DEV_AUTH_COOKIE_NAME, token, getDevSessionCookieOptions());
    return response;
  } catch (error) {
    if (error instanceof DevAuthStoreError && error.code === "DUPLICATE_EMAIL") {
      return NextResponse.json({ error: error.message }, { status: 409 });
    }
    console.error("[DEV AUTH SIGN-UP ERROR]", error);
    return NextResponse.json({ error: "Could not create test account." }, { status: 500 });
  }
}
