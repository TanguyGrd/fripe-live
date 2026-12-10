"use client";

import { useRef } from "react";
import { useRouter } from "next/navigation";
import { useRealtimeTopic } from "@/hooks/useRealtimeTopic";

/** Rafraîchit la page serveur quand une commande de l'utilisateur change (canal privé « user:<id> »). */
export function UserRealtimeRefresh({ userId }: { userId: string }) {
  const router = useRouter();
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const refresh = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => router.refresh(), 300);
  };
  useRealtimeTopic(`user:${userId}`, { onChange: refresh, onResync: refresh });
  return null;
}
