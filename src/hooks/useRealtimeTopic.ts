"use client";

import { useEffect, useRef, useState } from "react";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";
import type { DbChange } from "@/types/app";

export type ChannelStatus = "connecting" | "connected" | "reconnecting";

type Options = {
  /** Clé de présence (id utilisateur) : compte les spectateurs connectés. Null = anonyme, pas de présence. */
  presenceKey?: string | null;
  onChange: (change: DbChange) => void;
  /** Appelé après une reconnexion : rechargez l'état pour rattraper les événements manqués. */
  onResync?: () => void;
};

/**
 * Abonnement à un canal Broadcast PRIVÉ alimenté par les triggers SQL
 * (realtime.broadcast_changes). Les clients écoutent mais ne peuvent pas émettre.
 */
export function useRealtimeTopic(topic: string | null, { presenceKey = null, onChange, onResync }: Options) {
  const [status, setStatus] = useState<ChannelStatus>("connecting");
  const [presenceCount, setPresenceCount] = useState(0);
  const handlers = useRef({ onChange, onResync });

  useEffect(() => {
    handlers.current = { onChange, onResync };
  });

  useEffect(() => {
    if (!topic) return;
    const supabase = createClient();
    let channel: RealtimeChannel | null = null;
    let cancelled = false;
    let subscribedOnce = false;

    (async () => {
      await supabase.realtime.setAuth(); // jeton de session (ou clé publique pour un visiteur)
      if (cancelled) return;
      channel = supabase.channel(topic, {
        config: { private: true, ...(presenceKey ? { presence: { key: presenceKey } } : {}) },
      });
      channel.on("broadcast", { event: "*" }, ({ payload }) => handlers.current.onChange(payload as DbChange));
      if (presenceKey) {
        channel.on("presence", { event: "sync" }, () => {
          if (channel) setPresenceCount(Object.keys(channel.presenceState()).length);
        });
      }
      channel.subscribe(async (s) => {
        if (s === "SUBSCRIBED") {
          setStatus("connected");
          if (subscribedOnce) handlers.current.onResync?.();
          subscribedOnce = true;
          if (presenceKey && channel) await channel.track({ at: new Date().toISOString() });
        } else if (s === "CHANNEL_ERROR" || s === "TIMED_OUT") {
          setStatus("reconnecting");
        }
      });
    })();

    return () => {
      cancelled = true;
      if (channel) supabase.removeChannel(channel);
    };
  }, [topic, presenceKey]);

  return { status, presenceCount };
}

/** Compare deux horodatages ISO (updated_at) : true si `a` est plus récent ou égal à `b`. */
export function isNewerOrSame(a: string | null | undefined, b: string | null | undefined) {
  if (!a || !b) return true;
  const da = Date.parse(a);
  const db = Date.parse(b);
  if (da !== db) return da > db;
  return a >= b; // départage à la microseconde (format ISO identique)
}
