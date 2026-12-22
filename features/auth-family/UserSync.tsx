"use client";

import { useUser } from "@/lib/auth/client";
import { useEffect, useRef } from "react";

export default function UserSync() {
  const { isSignedIn, user } = useUser();
  const syncedRef = useRef<string | null>(null);

  useEffect(() => {
    if (!isSignedIn || !user) { syncedRef.current = null; return; }
    if (syncedRef.current === user.id) return;
    const id = user.id;
    syncedRef.current = id;
    void fetch("/api/user/sync", { method: "POST" }).then(async response => {
      if (!response.ok || !(await response.json()).syncedToDb) throw new Error("User sync not completed");
    }).catch((error: unknown) => {
      if (syncedRef.current === id) syncedRef.current = null;
      console.warn("[USER SYNC CLIENT ERROR]", error);
    });
  }, [isSignedIn, user]);

  return null;
}
