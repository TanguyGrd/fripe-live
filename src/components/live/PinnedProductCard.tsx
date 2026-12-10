"use client";

import { Gavel, ShoppingBag, Trophy } from "lucide-react";
import { AuctionCountdown } from "@/components/live/AuctionCountdown";
import { formatEUR } from "@/lib/format";
import { formatSize } from "@/lib/domain/sizes";
import { conditionLabel } from "@/lib/domain/conditions";
import { cn } from "@/lib/utils";
import type { Product } from "@/types/app";

type Props = {
  product: Product;
  remainingMs: number | null;
  meId: string | null;
};

/**
 * Étiquette dynamique épinglée en bas de l'écran :
 * « Veste Carhartt • Taille L • Très bon état • 25 € »
 */
export function PinnedProductCard({ product, remainingMs, meId }: Props) {
  const isAuction = product.sale_mode === "auction";
  const running = isAuction && product.status === "active" && remainingMs !== null && remainingMs > 0;
  const price = product.current_price_cents ?? product.start_price_cents;
  const iLead = meId !== null && product.current_winner_id === meId;
  const sold = product.status === "sold";

  return (
    <div
      key={`${product.id}-${product.bid_count}`}
      className={cn(
        "flex animate-pop items-center gap-3 rounded-2xl border border-white/10 bg-black/55 p-3 text-white shadow-2xl backdrop-blur-md",
        product.bid_count > 0 && running && "animate-flash",
      )}
    >
      {product.photo_url ? (
        // eslint-disable-next-line @next/next/no-img-element -- URL Storage dynamique, déjà optimisée
        <img src={product.photo_url} alt="" className="size-14 shrink-0 rounded-xl object-cover" />
      ) : (
        <div className="flex size-14 shrink-0 items-center justify-center rounded-xl bg-white/10">
          {isAuction ? <Gavel className="size-6 text-mint" /> : <ShoppingBag className="size-6 text-mint" />}
        </div>
      )}

      <div className="min-w-0 flex-1">
        <p className="truncate text-[15px] leading-tight font-bold">
          {product.title}
          {product.brand && <span className="font-medium text-white/70"> · {product.brand}</span>}
        </p>
        <p className="mt-0.5 truncate text-xs text-white/75">
          {formatSize(product.size_tag)} • {conditionLabel(product.condition)}
        </p>
        <div className="mt-1 flex items-baseline gap-2">
          <span className="text-xl font-extrabold tracking-tight text-mint tabular-nums">{formatEUR(price)}</span>
          <span className="truncate text-xs text-white/70">
            {sold ? (
              <span className="inline-flex items-center gap-1 font-semibold text-white">
                <Trophy className="size-3.5 text-amber-300" />
                {product.current_winner_id === meId ? "Tu l'as remporté !" : `Vendu à @${product.current_winner_username}`}
              </span>
            ) : isAuction ? (
              product.bid_count > 0 ? (
                iLead ? (
                  <span className="font-semibold text-mint">Tu mènes 🎉</span>
                ) : (
                  <>@{product.current_winner_username} mène · {product.bid_count} offre{product.bid_count > 1 ? "s" : ""}</>
                )
              ) : running ? (
                "Mise de départ"
              ) : product.status === "unsold" ? (
                "Pas d'offre"
              ) : (
                "Enchère 30 s · bientôt"
              )
            ) : (
              "Prix fixe"
            )}
          </span>
        </div>
      </div>

      {running && product.auction_ends_at && (
        <AuctionCountdown
          remainingMs={remainingMs}
          totalMs={product.auction_duration_s * 1000}
          endsAt={product.auction_ends_at}
        />
      )}
    </div>
  );
}
