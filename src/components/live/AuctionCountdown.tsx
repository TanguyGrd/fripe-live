"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

type Props = {
  remainingMs: number;
  totalMs: number;
  endsAt: string;
};

/** Chronomètre dégressif circulaire. Rouge sous 5 s, effet « +5 s » à chaque prolongation anti-sniping. */
export function AuctionCountdown({ remainingMs, totalMs, endsAt }: Props) {
  const seconds = Math.ceil(remainingMs / 1000);
  const progress = Math.max(0, Math.min(1, remainingMs / totalMs));
  const urgent = remainingMs <= 5000;
  const r = 22;
  const c = 2 * Math.PI * r;

  // Détection d'une prolongation (endsAt recule dans le futur)
  const prevEnds = useRef(endsAt);
  const [extendedAt, setExtendedAt] = useState<string | null>(null);
  useEffect(() => {
    const extended = Date.parse(endsAt) > Date.parse(prevEnds.current);
    prevEnds.current = endsAt;
    if (!extended) return;
    const show = setTimeout(() => setExtendedAt(endsAt), 0);
    const hide = setTimeout(() => setExtendedAt(null), 1200);
    return () => {
      clearTimeout(show);
      clearTimeout(hide);
    };
  }, [endsAt]);

  return (
    <div className="relative size-14 shrink-0" role="timer" aria-label={`${seconds} secondes restantes`}>
      <svg viewBox="0 0 52 52" className="size-full -rotate-90">
        <circle cx="26" cy="26" r={r} fill="rgba(0,0,0,0.35)" stroke="rgba(255,255,255,0.15)" strokeWidth="4" />
        <circle
          cx="26"
          cy="26"
          r={r}
          fill="none"
          stroke={urgent ? "var(--live)" : "var(--mint)"}
          strokeWidth="4"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - progress)}
          className="transition-[stroke-dashoffset] duration-100 ease-linear"
        />
      </svg>
      <span
        className={cn(
          "absolute inset-0 flex items-center justify-center font-mono text-lg font-bold tabular-nums",
          urgent ? "text-live" : "text-white",
          urgent && remainingMs > 0 && "animate-pop",
        )}
        key={urgent ? seconds : "calm"}
      >
        {seconds}
      </span>
      {extendedAt && (
        <span className="absolute -top-3 left-1/2 -translate-x-1/2 animate-pop rounded-full bg-mint px-1.5 text-[10px] font-bold text-black">
          +5 s
        </span>
      )}
    </div>
  );
}
