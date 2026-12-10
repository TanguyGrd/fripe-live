"use client";

import { publicEnv } from "@/lib/env";

function urlBase64ToUint8Array(base64: string) {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + padding).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

/**
 * Active les notifications Web Push sur cet appareil. Renvoie false si non supporté
 * (iOS : uniquement quand la PWA est installée sur l'écran d'accueil), refusé ou non configuré.
 */
export async function enablePush(): Promise<boolean> {
  if (typeof window === "undefined" || !("serviceWorker" in navigator) || !("PushManager" in window)) return false;
  if (!publicEnv.vapidPublicKey) return false;
  const registration = await navigator.serviceWorker.getRegistration();
  if (!registration) return false; // service worker enregistré uniquement en production
  const permission = await Notification.requestPermission();
  if (permission !== "granted") return false;

  const subscription =
    (await registration.pushManager.getSubscription()) ??
    (await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(publicEnv.vapidPublicKey),
    }));
  const res = await fetch("/api/push/subscribe", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(subscription.toJSON()),
  });
  return res.ok;
}
