import Link from "next/link";
import { Users } from "lucide-react";
import { RemindMeButton } from "@/components/feed/RemindMeButton";
import { categoryMeta } from "@/lib/domain/categories";
import { shortSize } from "@/lib/domain/sizes";
import { formatDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { LiveWithSeller } from "@/components/feed/LiveCard";

/** Live programmé : date, vendeur, personnes en attente, bouton « Me rappeler ». */
export function UpcomingLiveCard({ live, reminded, loggedIn }: { live: LiveWithSeller; reminded: boolean; loggedIn: boolean }) {
  const cat = categoryMeta(live.category);
  return (
    <article className="flex items-center gap-3 rounded-2xl border bg-card p-3 shadow-xs">
      <Link
        href={`/live/${live.id}`}
        className={cn("grid size-16 shrink-0 place-items-center overflow-hidden rounded-xl bg-gradient-to-br text-3xl", cat.gradient)}
      >
        {live.cover_url ? (
          // eslint-disable-next-line @next/next/no-img-element -- URL Storage dynamique
          <img src={live.cover_url} alt="" className="size-full object-cover" />
        ) : (
          cat.emoji
        )}
      </Link>
      <div className="min-w-0 flex-1">
        <p className="text-xs font-semibold text-primary">{formatDateTime(live.scheduled_at)}</p>
        <Link href={`/live/${live.id}`} className="line-clamp-1 font-bold leading-snug">
          {live.title}
        </Link>
        <p className="flex items-center gap-2 truncate text-xs text-muted-foreground">
          <span>@{live.seller?.username}</span>
          {live.dominant_size && <span className="rounded bg-accent px-1 font-semibold text-accent-foreground">{shortSize(live.dominant_size)}</span>}
          {live.reminder_count > 0 && (
            <span className="flex items-center gap-0.5">
              <Users className="size-3" /> {live.reminder_count}
            </span>
          )}
        </p>
      </div>
      <RemindMeButton liveId={live.id} initialReminded={reminded} loggedIn={loggedIn} />
    </article>
  );
}
