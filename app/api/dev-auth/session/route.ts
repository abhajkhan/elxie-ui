import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { DEV_AUTH_COOKIE_NAME, isDevAuthEnabled } from "@/lib/auth/dev/config";
import { getDevSessionFromToken } from "@/lib/auth/dev/store";

export async function GET() {
  if (!isDevAuthEnabled()) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const cookieStore = await cookies();
  const active = getDevSessionFromToken(cookieStore.get(DEV_AUTH_COOKIE_NAME)?.value);
  return NextResponse.json(
    { user: active?.user ?? null, session: active?.session ?? null },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
