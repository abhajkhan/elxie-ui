import { NextResponse } from "next/server";
import { DEV_AUTH_COOKIE_NAME, isDevAuthEnabled } from "@/lib/auth/dev/config";
import { getDevSessionCookieOptions } from "@/lib/auth/dev/store";

export async function POST() {
  if (!isDevAuthEnabled()) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const response = NextResponse.json(
    { ok: true },
    { headers: { "Cache-Control": "private, no-store" } },
  );
  response.cookies.set(DEV_AUTH_COOKIE_NAME, "", getDevSessionCookieOptions(0));
  return response;
}
