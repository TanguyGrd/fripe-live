"use client";

import { useEffect, useState } from "react";

/**
 * Millisecondes restantes avant `endsAt` (heure serveur), rafraîchies tous les 100 ms.
 * Renvoie null si aucun chrono n'est en cours.
 */
export function useCountdown(endsAt: string | null | undefined, now: () => number): number | null {
  const [state, setState] = useState<{ endsAt: string; remaining: number } | null>(null);

  useEffect(() => {
    if (!endsAt) return;
    const end = Date.parse(endsAt);
    const tick = () => setState({ endsAt, remaining: Math.max(0, end - now()) });
    const raf = requestAnimationFrame(tick);
    const id = setInterval(tick, 100);
    return () => {
      cancelAnimationFrame(raf);
      clearInterval(id);
    };
  }, [endsAt, now]);

  if (!endsAt || !state || state.endsAt !== endsAt) return null;
  return state.remaining;
}
