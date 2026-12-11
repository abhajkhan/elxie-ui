"use client";
import { useEffect } from "react";
export default function ServiceWorkerRegister() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    void navigator.serviceWorker.register("/sw.js", { updateViaCache: "none" })
      .catch(error => console.warn("[PWA] Service worker registration failed", error));
    // Updates activate naturally after controlled tabs close; never force-reload a robot session.
  }, []);
  return null;
}
