import { NextResponse } from "next/server";
import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";
import { testLoginEnabled } from "./lib/domain/testLogin";

const isApiRoute = createRouteMatcher(["/(api|trpc)(.*)"]);
const isPublicRoute = createRouteMatcher(["/sign-in(.*)", "/sign-up(.*)", "/api/robot-pairing"]);

export default clerkMiddleware(async (auth, req) => {
  const path = req.nextUrl.pathname;
  if (testLoginEnabled && !isApiRoute(req)) {
    if (path !== "/welcome") return NextResponse.next();
    const home = req.nextUrl.clone();
    home.pathname = "/";
    return NextResponse.redirect(home);
  }
  if (path === "/" || path === "/welcome") {
    const { userId } = await auth();
    if (path === "/welcome" && !userId) return NextResponse.next();
    if (path === "/welcome" || !userId) {
      const destination = req.nextUrl.clone();
      destination.pathname = userId ? "/" : "/welcome";
      return NextResponse.redirect(destination);
    }
  }
  if (!isPublicRoute(req)) {
    await auth.protect();
  }
});

export const config = {
  matcher: [
    // Skip Next.js internals and all static files, unless found in search params
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    // Always run for Clerk's auto-proxy path
    "/__clerk/:path*",
    // Always run for API routes
    "/(api|trpc)(.*)",
  ],
};