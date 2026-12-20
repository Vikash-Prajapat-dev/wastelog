"use client";

import { useEffect } from "react";

/** Browsers allow this only over HTTPS or on the server itself; elsewhere it does nothing. */
export function ServiceWorker() {
  useEffect(() => {
    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
  }, []);
  return null;
}
