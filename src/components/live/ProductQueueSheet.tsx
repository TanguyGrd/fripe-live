"use client";

import { Gavel, Pin, PinOff, ShoppingBag, Timer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { formatEUR } from "@/lib/format";
import { shortSize } from "@/lib/domain/sizes";
import { conditionLabel } from "@/lib/domain/conditions";
import { cn } from "@/lib/utils";
import type { Product } from "@/types/app";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  products: Product[];
  pinnedId: string | null;
  auctionRunning: boolean;
  isLive: boolean;
  onPin: (productId: string | null) => void;
  onStartAuction: (productId: string) => void;
};

const STATUS: Record<Product["status"], { label: string; className: string }> = {
  draft: { label: "En attente", className: "bg-white/10 text-white/80" },
  active: { label: "En vente", className: "bg-mint/20 text-mint" },
  sold: { label: "Vendu", className: "bg-emerald-500 text-black" },
  unsold: { label: "Invendu", className: "bg-amber-400/20 text-amber-300" },
  withdrawn: { label: "Retiré", className: "bg-white/10 text-white/50" },
};

/** File des articles préparés par le vendeur : épingler, lancer le chrono. */
export function ProductQueueSheet({ open, onOpenChange, products, pinnedId, auctionRunning, isLive, onPin, onStartAuction }: Props) {
  const sorted = [...products].sort((a, b) => a.position - b.position || a.created_at.localeCompare(b.created_at));
  const sold = products.filter((p) => p.status === "sold");
  const revenue = sold.reduce((s, p) => s + (p.sold_price_cents ?? 0), 0);

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent dark>
        <SheetHeader>
          <SheetTitle>Mes articles ({products.length})</SheetTitle>
          <SheetDescription>
            {sold.length} vendu{sold.length > 1 ? "s" : ""} · {formatEUR(revenue)} de ventes pendant ce live
          </SheetDescription>
        </SheetHeader>

        {sorted.length === 0 && <p className="py-6 text-center text-sm text-white/60">Aucun article pour l&apos;instant.</p>}

        <ul className="flex flex-col gap-2">
          {sorted.map((p) => {
            const pinned = p.id === pinnedId;
            const canPin = isLive && !pinned && ["draft", "unsold", "active"].includes(p.status) && !auctionRunning;
            const canStart = isLive && pinned && p.sale_mode === "auction" && ["draft", "unsold"].includes(p.status);
            return (
              <li key={p.id} className={cn("flex items-center gap-3 rounded-2xl border p-3", pinned ? "border-mint/60 bg-mint/10" : "border-white/10 bg-white/5")}>
                <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-white/10">
                  {p.sale_mode === "auction" ? <Gavel className="size-4" /> : <ShoppingBag className="size-4" />}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">{p.title}</p>
                  <p className="truncate text-xs text-white/60">
                    {shortSize(p.size_tag)} · {conditionLabel(p.condition)} · {formatEUR(p.sold_price_cents ?? p.current_price_cents ?? p.start_price_cents)}
                  </p>
                  <span className={cn("mt-1 inline-block rounded-full px-2 py-0.5 text-[10px] font-semibold", STATUS[p.status].className)}>
                    {pinned ? "📌 Épinglé · " : ""}
                    {STATUS[p.status].label}
                    {p.status === "sold" && p.current_winner_username ? ` à @${p.current_winner_username}` : ""}
                  </span>
                </div>
                {canStart && (
                  <Button size="sm" onClick={() => onStartAuction(p.id)}>
                    <Timer /> Chrono
                  </Button>
                )}
                {canPin && (
                  <Button size="sm" variant="glass" onClick={() => onPin(p.id)}>
                    <Pin /> Épingler
                  </Button>
                )}
                {pinned && !auctionRunning && !canStart && (
                  <Button size="icon-sm" variant="glass" aria-label="Désépingler" onClick={() => onPin(null)}>
                    <PinOff />
                  </Button>
                )}
              </li>
            );
          })}
        </ul>
      </SheetContent>
    </Sheet>
  );
}
