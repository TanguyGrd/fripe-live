import Link from "next/link";
import { Eye } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { categoryMeta } from "@/lib/domain/categories";
import { shortSize } from "@/lib/domain/sizes";
import { formatCount } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { Live, PublicProfile } from "@/types/app";

export type LiveWithSeller = Live & { seller: PublicProfile | null };

/** Vignette 9:16 d'un live EN DIRECT (badge, spectateurs, taille dominante). */
export function LiveCard({ live }: { live: LiveWithSeller }) {
  const cat = categoryMeta(live.category);
  return (
    <Link
      href={`/live/${live.id}`}
      className="group relative block aspect-[9/16] overflow-hidden rounded-2xl bg-secondary shadow-sm"
    >
      {live.cover_url ? (
        // eslint-disable-next-line @next/next/no-img-element -- URL Storage dynamique
        <img src={live.cover_url} alt="" className="absolute inset-0 size-full object-cover transition-transform group-hover:scale-105" />
      ) : (
        <div className={cn("absolute inset-0 grid place-items-center bg-gradient-to-br text-6xl", cat.gradient)}>
          <span className="drop-shadow-lg">{cat.emoji}</span>
        </div>
      )}
      <div className="absolute inset-0 bg-gradient-to-b from-black/40 via-transparent to-black/80" />

      <div className="absolute inset-x-2 top-2 flex items-center justify-between gap-1">
        <Badge variant="live" className="gap-1 px-2 py-0.5 text-[10px]">
          <span className="size-1.5 animate-live-pulse rounded-full bg-white" /> En direct
        </Badge>
        <Badge variant="glass" className="gap-1 px-2 py-0.5 text-[11px]">
          <Eye className="size-3" /> {formatCount(live.viewer_count)}
        </Badge>
      </div>

      <div className="absolute inset-x-2.5 bottom-2.5 text-white">
        {live.dominant_size && (
          <span className="mb-1.5 inline-block rounded-md bg-mint px-1.5 py-0.5 text-[11px] font-bold text-secondary">
            Surtout du {shortSize(live.dominant_size)}
          </span>
        )}
        <p className="line-clamp-2 text-sm font-bold leading-tight">{live.title}</p>
        <p className="mt-0.5 truncate text-xs text-white/75">@{live.seller?.username}</p>
      </div>
    </Link>
  );
}
