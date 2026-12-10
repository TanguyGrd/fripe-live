"use client";

import { Gavel, Loader2, ShoppingBag } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatEUR } from "@/lib/format";
import type { Product } from "@/types/app";

type Props = {
  product: Product | null;
  remainingMs: number | null;
  meId: string | null;
  busy: boolean;
  onBid: (amountCents: number) => void;
  onBuy: () => void;
};

/** Action rapide en 1 clic : « Acheter maintenant » (prix fixe) ou « Enchérir +2 € » (enchère). */
export function BuyerActionBar({ product, remainingMs, meId, busy, onBid, onBuy }: Props) {
  if (!product) return null;

  if (product.sale_mode === "fixed") {
    if (product.status !== "active") return null;
    return (
      <Button size="xl" className="w-full text-base shadow-lg shadow-emerald-900/40" disabled={busy} onClick={onBuy}>
        {busy ? <Loader2 className="animate-spin" /> : <ShoppingBag />}
        Acheter maintenant · {formatEUR(product.start_price_cents)}
      </Button>
    );
  }

  const running = product.status === "active" && remainingMs !== null && remainingMs > 0;
  if (!running) return null;

  const iLead = meId !== null && product.current_winner_id === meId;
  const first = product.bid_count === 0;
  const nextAmount = first ? product.start_price_cents : (product.current_price_cents ?? 0) + product.bid_increment_cents;

  if (iLead) {
    return (
      <Button size="xl" variant="glass" className="w-full text-base" disabled>
        Tu mènes l&apos;enchère 🎉
      </Button>
    );
  }

  return (
    <Button
      size="xl"
      className="w-full text-base shadow-lg shadow-emerald-900/40"
      disabled={busy}
      onClick={() => onBid(nextAmount)}
    >
      {busy ? <Loader2 className="animate-spin" /> : <Gavel />}
      {first ? `Enchérir ${formatEUR(nextAmount)}` : `Enchérir +${formatEUR(product.bid_increment_cents)}`}
      {!first && <span className="font-medium opacity-80">· {formatEUR(nextAmount)}</span>}
    </Button>
  );
}
