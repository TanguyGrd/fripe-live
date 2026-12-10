import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { ChevronRight, MapPin, Package, Ruler, Store, UserRound } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import { PaymentMethodRow, PushRow, SignOutRow } from "@/components/profile/ProfileActions";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Skeleton } from "@/components/ui/skeleton";
import { shortSize } from "@/lib/domain/sizes";
import { getUser } from "@/lib/supabase/server";
import type { RelayPoint } from "@/types/app";

export const metadata: Metadata = { title: "Profil" };

export default function ProfilePage() {
  return (
    <>
      <PageHeader title="Profil" />
      <main className="mx-auto max-w-lg px-4">
        <Suspense fallback={<Skeleton className="h-80 rounded-2xl" />}>
          <Profile />
        </Suspense>
      </main>
    </>
  );
}

const row = "flex items-center gap-3 px-4 py-3.5 text-sm font-medium hover:bg-muted/60";

async function Profile() {
  const { supabase, user } = await getUser();
  if (!user) redirect("/connexion?suivant=/profil");
  const [{ data: profile }, { data: pp }] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", user.id).single(),
    supabase.from("profiles_private").select("fav_sizes, has_payment_method, default_relay_point").eq("id", user.id).single(),
  ]);
  if (!profile) redirect("/connexion");
  const relay = pp?.default_relay_point as unknown as RelayPoint | null;

  return (
    <div className="flex flex-col gap-5 pb-4">
      <div className="flex items-center gap-4">
        <Avatar className="size-16">
          {profile.avatar_url && <AvatarImage src={profile.avatar_url} alt="" />}
          <AvatarFallback className="text-xl">{profile.username.slice(0, 2).toUpperCase()}</AvatarFallback>
        </Avatar>
        <div className="min-w-0">
          <p className="truncate text-lg font-bold">{profile.display_name || profile.username}</p>
          <p className="text-sm text-muted-foreground">
            @{profile.username}
            {profile.is_seller && ` · ${profile.sales_count} vente${profile.sales_count > 1 ? "s" : ""}`}
          </p>
        </div>
      </div>

      <div className="divide-y overflow-hidden rounded-2xl border bg-card">
        <Link href="/profil/ma-taille" className={row}>
          <Ruler className="size-5 text-primary" />
          <span className="flex-1">Ma taille</span>
          <span className="max-w-40 truncate text-muted-foreground">
            {pp?.fav_sizes?.length ? pp.fav_sizes.map(shortSize).join(" · ") : "À définir"}
          </span>
          <ChevronRight className="size-4 text-muted-foreground" />
        </Link>
        <PaymentMethodRow hasCard={Boolean(pp?.has_payment_method)} />
        <div className={row}>
          <MapPin className="size-5 text-primary" />
          <span className="flex-1">Point relais favori</span>
          <span className="max-w-44 truncate text-muted-foreground">{relay ? relay.name : "Choisi au 1er paiement"}</span>
        </div>
        <Link href="/commandes" className={row}>
          <Package className="size-5 text-primary" />
          <span className="flex-1">Mes commandes</span>
          <ChevronRight className="size-4 text-muted-foreground" />
        </Link>
        <PushRow />
      </div>

      <div className="divide-y overflow-hidden rounded-2xl border bg-card">
        <Link href={profile.is_seller ? "/vendeur" : "/vendeur/devenir-vendeur"} className={row}>
          <Store className="size-5 text-primary" />
          <span className="flex-1">{profile.is_seller ? "Espace vendeur" : "Devenir vendeur"}</span>
          <ChevronRight className="size-4 text-muted-foreground" />
        </Link>
        <Link href={`/u/${profile.username}`} className={row}>
          <UserRound className="size-5 text-primary" />
          <span className="flex-1">Voir mon profil public</span>
          <ChevronRight className="size-4 text-muted-foreground" />
        </Link>
        <SignOutRow />
      </div>
    </div>
  );
}
