import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import { PageHeader } from "@/components/layout/PageHeader";
import { CheckoutForm } from "@/components/checkout/CheckoutForm";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { formatSize } from "@/lib/domain/sizes";
import { formatEUR } from "@/lib/format";
import { shippingQuote } from "@/lib/shipping/rates";
import { getUser } from "@/lib/supabase/server";
import type { RelayPoint } from "@/types/app";

export const metadata: Metadata = { title: "Paiement" };

export default function CheckoutPage({ params }: PageProps<"/commandes/[id]/paiement">) {
  return (
    <>
      <PageHeader title="Payer mon panier" back="/commandes" />
      <main className="mx-auto max-w-lg px-4 pb-6">
        <Suspense fallback={<Skeleton className="h-96 rounded-2xl" />}>
          <Checkout params={params} />
        </Suspense>
      </main>
    </>
  );
}

async function Checkout({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, user } = await getUser();
  if (!user) redirect(`/connexion?suivant=/commandes/${id}/paiement`);
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();

  const [{ data: order }, { data: pp }] = await Promise.all([
    supabase
      .from("orders")
      .select("*, items:order_items(*), seller:profiles!orders_seller_id_fkey(username), live:lives(id, title)")
      .eq("id", id)
      .eq("buyer_id", user.id)
      .maybeSingle(),
    supabase.from("profiles_private").select("default_relay_point, has_payment_method").eq("id", user.id).single(),
  ]);
  if (!order) notFound();
  if (!["cart", "pending_payment"].includes(order.status)) redirect(`/commandes/${id}`);

  if (!order.payment_due_at) {
    return (
      <div className="flex flex-col items-center gap-4 py-12 text-center">
        <span className="text-5xl">🔴</span>
        <p className="font-semibold">Le live est encore en cours</p>
        <p className="text-sm text-muted-foreground">Tu paieras tous tes articles en une seule fois à la fin du live, avec un seul frais de port.</p>
        <Button asChild>
          <Link href={`/live/${order.live_id}`}>Retourner au live</Link>
        </Button>
      </div>
    );
  }

  const quote = shippingQuote(order.items.map((i) => i.package_size));
  return (
    <div className="flex flex-col gap-6">
      <section className="rounded-2xl border bg-card p-3">
        <p className="mb-2 px-1 text-sm text-muted-foreground">
          Live « {order.live?.title} » · @{order.seller?.username}
        </p>
        <ul className="divide-y">
          {order.items.map((item) => (
            <li key={item.id} className="flex items-center gap-3 py-2">
              {item.photo_url ? (
                // eslint-disable-next-line @next/next/no-img-element -- URL Storage dynamique
                <img src={item.photo_url} alt="" className="size-12 rounded-xl object-cover" />
              ) : (
                <span className="grid size-12 place-items-center rounded-xl bg-accent">👕</span>
              )}
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold">{item.title}</p>
                <p className="text-xs text-muted-foreground">{formatSize(item.size_tag)}</p>
              </div>
              <p className="text-sm font-bold">{formatEUR(item.price_cents)}</p>
            </li>
          ))}
        </ul>
      </section>
      <CheckoutForm
        orderId={order.id}
        itemsCents={order.items_total_cents}
        shippingCents={quote.shippingCents}
        defaultRelay={(order.relay_point ?? pp?.default_relay_point ?? null) as unknown as RelayPoint | null}
        hasPaymentMethod={Boolean(pp?.has_payment_method)}
      />
    </div>
  );
}
