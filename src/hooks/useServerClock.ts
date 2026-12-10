"use client";

import { useCallback, useEffect, useRef } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database.types";

/**
 * Horloge synchronisée sur le serveur : le chrono des enchères ne dépend pas
 * de l'heure (souvent fausse) du téléphone. 3 mesures, on garde la plus rapide.
 */
export function useServerClock(supabase: SupabaseClient<Database>) {
  const offsetRef = useRef(0);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const samples: { offset: number; rtt: number }[] = [];
      for (let i = 0; i < 3; i++) {
        const t0 = Date.now();
        const { data, error } = await supabase.rpc("server_now");
        const t1 = Date.now();
        if (!error && data) samples.push({ offset: Date.parse(data) - (t0 + t1) / 2, rtt: t1 - t0 });
      }
      if (!cancelled && samples.length) {
        samples.sort((a, b) => a.rtt - b.rtt);
        offsetRef.current = samples[0].offset;
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [supabase]);

  return useCallback(() => Date.now() + offsetRef.current, []);
}
