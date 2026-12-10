"use client";

import Link from "next/link";
import { ShoppingBag } from "lucide-react";
import { formatEUR } from "@/lib/format";
import type { Order } from "@/types/app";

/** Panier unique du live : tous les articles gagnés partent dans un seul colis. */
export function CartPill({ cart }: { cart: Order | null }) {
  if (!cart || cart.item_count === 0) return null;
  return (
    <Link
      href="/commandes"
      className="flex w-fit animate-pop items-center gap-2 rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-black shadow-lg"
    >
      <ShoppingBag className="size-4 text-primary" />
      {cart.item_count} article{cart.item_count > 1 ? "s" : ""} · {formatEUR(cart.items_total_cents)}
      <span className="rounded-full bg-accent px-1.5 py-0.5 text-[10px] text-accent-foreground">1 seul port</span>
    </Link>
  );
}
