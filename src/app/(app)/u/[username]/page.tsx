import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/layout/PageHeader";
import { LiveCard, type LiveWithSeller } from "@/components/feed/LiveCard";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { formatDateTime } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

export default function PublicProfilePage({ params }: PageProps<"/u/[username]">) {
  return (
    <>
      <PageHeader title="Profil" back="/" />
      <main className="mx-auto max-w-lg px-4 pb-6">
        <Suspense fallback={<Skeleton className="h-64 rounded-2xl" />}>
          <PublicProfile params={params} />
        </Suspense>
      </main>
    </>
  );
}

async function PublicProfile({ params }: { params: Promise<{ username: string }> }) {
  const { username } = await params;
  const supabase = await createClient();
  const { data: profile } = await supabase
    .from("profiles")
    .select("id, username, display_name, avatar_url, bio, is_seller, sales_count, created_at")
    .eq("username", decodeURIComponent(username).toLowerCase())
    .maybeSingle();
  if (!profile) notFound();

  const { data: lives } = await supabase
    .from("lives")
    .select("*, seller:profiles!lives_seller_id_fkey(id, username, display_name, avatar_url)")
    .eq("seller_id", profile.id)
    .in("status", ["live", "scheduled"])
    .order("scheduled_at")
    .limit(10);
  const all = (lives ?? []) as LiveWithSeller[];

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col items-center gap-2 text-center">
        <Avatar className="size-20">
          {profile.avatar_url && <AvatarImage src={profile.avatar_url} alt="" />}
          <AvatarFallback className="text-2xl">{profile.username.slice(0, 2).toUpperCase()}</AvatarFallback>
        </Avatar>
        <p className="text-xl font-bold">{profile.display_name || profile.username}</p>
        <p className="text-sm text-muted-foreground">
          @{profile.username}
          {profile.is_seller && ` · ${profile.sales_count} vente${profile.sales_count > 1 ? "s" : ""}`}
        </p>
        {profile.is_seller && <Badge variant="mint">Vendeur vérifié</Badge>}
        {profile.bio && <p className="max-w-sm text-sm">{profile.bio}</p>}
      </div>

      {all.some((l) => l.status === "live") && (
        <div className="grid grid-cols-2 gap-3">
          {all.filter((l) => l.status === "live").map((l) => (
            <LiveCard key={l.id} live={l} />
          ))}
        </div>
      )}
      {all.some((l) => l.status === "scheduled") && (
        <section className="flex flex-col gap-2">
          <h2 className="font-bold">Prochains lives</h2>
          {all.filter((l) => l.status === "scheduled").map((l) => (
            <Link key={l.id} href={`/live/${l.id}`} className="rounded-2xl border bg-card p-3 text-sm">
              <span className="block font-semibold text-primary">{formatDateTime(l.scheduled_at)}</span>
              {l.title}
            </Link>
          ))}
        </section>
      )}
    </div>
  );
}
