"use client";

import { useEffect } from "react";

/** Enregistre le service worker (cache hors-ligne + notifications push) en production. */
export function ServiceWorkerRegister() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => {
      /* PWA facultative : on ignore les échecs d'enregistrement */
    });
  }, []);
  return null;
}
