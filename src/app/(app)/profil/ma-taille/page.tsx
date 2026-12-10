import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { PageHeader } from "@/components/layout/PageHeader";
import { SizePreferences } from "@/components/profile/SizePreferences";
import { Skeleton } from "@/components/ui/skeleton";
import { getUser } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Ma taille" };

export default function SizesPage() {
  return (
    <>
      <PageHeader title="Ma taille" back="/profil" />
      <main className="mx-auto max-w-lg px-4 pb-6">
        <p className="mb-5 text-sm text-muted-foreground">
          Sélectionne tes tailles : le filtre « À ma taille » ne te montrera que les lives qui ont des articles pour toi.
        </p>
        <Suspense fallback={<Skeleton className="h-72 rounded-2xl" />}>
          <Sizes />
        </Suspense>
      </main>
    </>
  );
}

async function Sizes() {
  const { supabase, user } = await getUser();
  if (!user) redirect("/connexion?suivant=/profil/ma-taille");
  const { data } = await supabase.from("profiles_private").select("fav_sizes").eq("id", user.id).single();
  return <SizePreferences userId={user.id} initial={data?.fav_sizes ?? []} />;
}
