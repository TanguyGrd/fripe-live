import Link from "next/link";
import { Suspense } from "react";
import { Radio, Ruler } from "lucide-react";
import { FeedFilters, FEED_FILTERS, type FeedFilter } from "@/components/feed/FeedFilters";
import { LiveCard, type LiveWithSeller } from "@/components/feed/LiveCard";
import { UpcomingLiveCard } from "@/components/feed/UpcomingLiveCard";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { CATEGORIES, type LiveCategory } from "@/lib/domain/categories";
import { shortSize } from "@/lib/domain/sizes";
import { getUser } from "@/lib/supabase/server";
import { APP_NAME } from "@/lib/env";

/** Lives programmés dont l'heure vient de passer : toujours affichés (« Bientôt »). Requête par requête, côté serveur. */
const oneHourAgo = () => new Date(Date.now() - 3_600_000).toISOString();

const LIVE_SELECT = "*, seller:profiles!lives_seller_id_fkey(id, username, display_name, avatar_url)";

export default function HomePage({ searchParams }: PageProps<"/">) {
  return (
    <main className="mx-auto max-w-lg px-4">
      <header className="pt-safe flex items-center justify-between py-4">
        <div>
          <p className="text-2xl font-black tracking-tight">
            {APP_NAME}
            <span className="ml-1 inline-block size-2.5 animate-live-pulse rounded-full bg-live align-middle" />
          </p>
          <p className="text-sm text-muted-foreground">La seconde main, en direct.</p>
        </div>
        <Button asChild size="sm" variant="secondary">
          <Link href="/vendeur">
            <Radio className="text-mint" /> Lancer un live
          </Link>
        </Button>
      </header>
      <Suspense fallback={<FeedSkeleton />}>
        <Feed searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Feed({ searchParams }: { searchParams: PageProps<"/">["searchParams"] }) {
  const { filtre } = await searchParams;
  const raw = typeof filtre === "string" ? filtre : "tous";
  const category = CATEGORIES.find((c) => c.value === raw)?.value as LiveCategory | undefined;
  const active: FeedFilter = (FEED_FILTERS.find((f) => f.value === raw)?.value ?? "tous") as FeedFilter;

  const { supabase, user } = await getUser();
  let favSizes: string[] = [];
  let reminded = new Set<string>();
  if (user) {
    const [{ data: pp }, { data: rem }] = await Promise.all([
      supabase.from("profiles_private").select("fav_sizes").eq("id", user.id).maybeSingle(),
      supabase.from("live_reminders").select("live_id").eq("user_id", user.id),
    ]);
    favSizes = pp?.fav_sizes ?? [];
    reminded = new Set((rem ?? []).map((r) => r.live_id));
  }

  const needSizes = raw === "ma-taille" && favSizes.length === 0;
  let liveQ = supabase.from("lives").select(LIVE_SELECT).eq("status", "live").order("viewer_count", { ascending: false }).limit(30);
  let upQ = supabase
    .from("lives")
    .select(LIVE_SELECT)
    .eq("status", "scheduled")
    .gte("scheduled_at", oneHourAgo())
    .order("scheduled_at")
    .limit(20);
  if (raw === "ma-taille" && favSizes.length) {
    liveQ = liveQ.overlaps("size_tags", favSizes);
    upQ = upQ.overlaps("size_tags", favSizes);
  }
  if (category) {
    liveQ = liveQ.eq("category", category);
    upQ = upQ.eq("category", category);
  }
  const [{ data: lives }, { data: upcoming }] = needSizes ? [{ data: [] }, { data: [] }] : await Promise.all([liveQ, upQ]);

  return (
    <div className="flex flex-col gap-6">
      <FeedFilters active={active} />

      {raw === "ma-taille" && (
        <div className="flex items-center gap-3 rounded-2xl bg-accent p-3 text-sm text-accent-foreground">
          <Ruler className="size-5 shrink-0" />
          <p className="flex-1">
            {favSizes.length
              ? `Tes tailles : ${favSizes.map(shortSize).join(", ")}`
              : user
                ? "Indique tes tailles pour voir les lives faits pour toi."
                : "Connecte-toi et indique tes tailles."}
          </p>
          <Link href={user ? "/profil/ma-taille" : "/connexion?suivant=/profil/ma-taille"} className="font-bold underline">
            {favSizes.length ? "Modifier" : "Choisir"}
          </Link>
        </div>
      )}

      <section aria-labelledby="en-direct">
        <h2 id="en-direct" className="mb-3 flex items-center gap-2 text-lg font-bold">
          <span className="size-2 animate-live-pulse rounded-full bg-live" /> En direct
        </h2>
        {lives?.length ? (
          <div className="grid grid-cols-2 gap-3">
            {(lives as LiveWithSeller[]).map((l) => (
              <LiveCard key={l.id} live={l} />
            ))}
          </div>
        ) : (
          <p className="rounded-2xl border border-dashed p-6 text-center text-sm text-muted-foreground">
            Aucun live en ce moment{active !== "tous" || category ? " pour ce filtre" : ""}. Active un rappel ci-dessous 👇
          </p>
        )}
      </section>

      <section aria-labelledby="bientot">
        <h2 id="bientot" className="mb-3 text-lg font-bold">
          Prochains lives
        </h2>
        {upcoming?.length ? (
          <div className="flex flex-col gap-2.5">
            {(upcoming as LiveWithSeller[]).map((l) => (
              <UpcomingLiveCard key={l.id} live={l} reminded={reminded.has(l.id)} loggedIn={Boolean(user)} />
            ))}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">Aucun live programmé pour l&apos;instant.</p>
        )}
      </section>
    </div>
  );
}

function FeedSkeleton() {
  return (
    <div className="flex flex-col gap-6">
      <div className="flex gap-2">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-9 w-20 rounded-full" />
        ))}
      </div>
      <div className="grid grid-cols-2 gap-3">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="aspect-[9/16] rounded-2xl" />
        ))}
      </div>
    </div>
  );
}
