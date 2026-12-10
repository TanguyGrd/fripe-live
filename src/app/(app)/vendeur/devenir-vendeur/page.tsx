import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { BadgePercent, CheckCircle2, Clock, Lock, Tag } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import { StripeConnectButton } from "@/components/seller/StripeButtons";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { createAdminClient } from "@/lib/supabase/admin";
import { getUser } from "@/lib/supabase/server";
import { refreshConnectAccount } from "@/lib/stripe/connect";
import { serverFlags } from "@/lib/env";

export const metadata: Metadata = { title: "Devenir vendeur" };

const PERKS = [
  { Icon: BadgePercent, title: "8 % de commission seulement", text: "Uniquement sur les articles vendus. Aucun abonnement." },
  { Icon: Lock, title: "Paiement garanti", text: "L'acheteur paie à la fin du live ; tu es payé dès qu'il confirme la réception." },
  { Icon: Tag, title: "Étiquette automatique", text: "Une seule étiquette point relais par acheteur et par live." },
];

export default function BecomeSellerPage({ searchParams }: PageProps<"/vendeur/devenir-vendeur">) {
  return (
    <>
      <PageHeader title="Devenir vendeur" back="/profil" />
      <main className="mx-auto flex max-w-lg flex-col gap-6 px-4 pb-6">
        <div>
          <h2 className="text-2xl font-black tracking-tight">Vends ton dressing en direct 🎥</h2>
          <p className="mt-1 text-muted-foreground">Enchères de 30 secondes, prix fixes, chat en direct : vide ton placard en une soirée.</p>
        </div>
        <ul className="flex flex-col gap-3">
          {PERKS.map(({ Icon, title, text }) => (
            <li key={title} className="flex gap-3 rounded-2xl border bg-card p-4">
              <Icon className="size-6 shrink-0 text-primary" />
              <div>
                <p className="font-bold">{title}</p>
                <p className="text-sm text-muted-foreground">{text}</p>
              </div>
            </li>
          ))}
        </ul>
        <Suspense fallback={<Skeleton className="h-14 rounded-2xl" />}>
          <OnboardingStatus searchParams={searchParams} />
        </Suspense>
      </main>
    </>
  );
}

async function OnboardingStatus({ searchParams }: { searchParams: PageProps<"/vendeur/devenir-vendeur">["searchParams"] }) {
  const { retour } = await searchParams;
  const { supabase, user } = await getUser();
  if (!user) redirect("/connexion?suivant=/vendeur/devenir-vendeur");

  // Retour de Stripe : relecture immédiate du compte (le webhook account.updated peut arriver après)
  if (retour && serverFlags.stripeEnabled) {
    const { data: pp } = await createAdminClient().from("profiles_private").select("stripe_account_id").eq("id", user.id).single();
    if (pp?.stripe_account_id) await refreshConnectAccount(pp.stripe_account_id).catch(() => null);
  }

  const [{ data: profile }, { data: pp }] = await Promise.all([
    supabase.from("profiles").select("is_seller").eq("id", user.id).single(),
    supabase.from("profiles_private").select("stripe_account_id, stripe_details_submitted").eq("id", user.id).single(),
  ]);

  if (profile?.is_seller) {
    return (
      <div className="flex flex-col gap-3 rounded-2xl bg-accent p-4 text-accent-foreground">
        <p className="flex items-center gap-2 font-bold">
          <CheckCircle2 className="size-5" /> Ton compte vendeur est actif
        </p>
        <Button asChild size="lg">
          <Link href="/vendeur/lives/nouveau">Programmer mon premier live</Link>
        </Button>
      </div>
    );
  }
  if (pp?.stripe_details_submitted) {
    return (
      <div className="flex flex-col gap-3">
        <p className="flex items-center gap-2 rounded-2xl bg-amber-50 p-4 text-sm text-amber-900">
          <Clock className="size-5 shrink-0" /> Stripe vérifie tes informations (quelques minutes en général). Cette page se mettra à jour.
        </p>
        <StripeConnectButton label="Compléter mes informations" />
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-2">
      <StripeConnectButton label={pp?.stripe_account_id ? "Reprendre mon inscription" : "Activer mon compte vendeur"} />
      <p className="text-center text-xs text-muted-foreground">
        {serverFlags.stripeEnabled
          ? "Vérification d'identité et IBAN sécurisés par Stripe (≈ 5 minutes)."
          : "Mode démo : ton compte vendeur est activé immédiatement, sans paiement réel."}
      </p>
    </div>
  );
}
