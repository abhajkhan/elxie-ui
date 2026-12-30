"use client";

import { useSyncExternalStore } from "react";

function subscribe(callback: () => void) {
  document.addEventListener("visibilitychange", callback);
  return () => document.removeEventListener("visibilitychange", callback);
}
const isVisible = () => !document.hidden;
const isVisibleOnServer = () => true;

/** False while the phone is locked or another app is in front. Then the remote plays ELXIE's missions. */
export function usePageVisible() {
  return useSyncExternalStore(subscribe, isVisible, isVisibleOnServer);
}
