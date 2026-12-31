"use client";

import { useAuth } from "@clerk/nextjs";
import { TEST_PARENT_ID, testLoginEnabled } from "../domain/testLogin";

/** Who uses the app. A real login always wins over the development test login. */
export function useAppAuth() {
  const { isLoaded, isSignedIn, userId, sessionId } = useAuth();
  if (testLoginEnabled && isLoaded && !isSignedIn) return { isSignedIn: true, userId: TEST_PARENT_ID, sessionId: "test-session" };
  return { isSignedIn, userId, sessionId };
}
