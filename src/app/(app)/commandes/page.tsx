import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { PageHeader } from "@/components/layout/PageHeader";
import { OrderCard } from "@/components/orders/OrderCard";
import { UserRealtimeRefresh } from "@/components/orders/UserRealtimeRefresh";
import { Skeleton } from "@/components/ui/skeleton";
import { ORDER_LIST_SELECT, type OrderListData } from "@/lib/orders/queries";
import { getUser } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Mes commandes" };

export default function OrdersPage() {
  return (
    <>
      <PageHeader title="Mes commandes" />
      <main className="mx-auto max-w-lg px-4">
        <Suspense fallback={<ListSkeleton />}>
          <Orders />
        </Suspense>
      </main>
    </>
  );
}

async function Orders() {
  const { supabase, user } = await getUser();
  if (!user) redirect("/connexion?suivant=/commandes");
  const { data } = await supabase
    .from("orders")
    .select(ORDER_LIST_SELECT)
    .eq("buyer_id", user.id)
    .order("created_at", { ascending: false })
    .limit(100);
  const orders = (data ?? []) as unknown as OrderListData[];

  const groups = [
    { title: "À payer", items: orders.filter((o) => (o.status === "cart" && o.payment_due_at) || o.status === "pending_payment") },
    { title: "Panier du live en cours", items: orders.filter((o) => o.status === "cart" && !o.payment_due_at) },
    { title: "En cours", items: orders.filter((o) => ["paid", "label_generated", "shipped", "delivered", "disputed"].includes(o.status)) },
    { title: "Terminées", items: orders.filter((o) => ["received", "funds_released", "cancelled", "refunded"].includes(o.status)) },
  ].filter((g) => g.items.length);

  return (
    <div className="flex flex-col gap-6 pb-4">
      <UserRealtimeRefresh userId={user.id} />
      {groups.length === 0 && (
        <div className="flex flex-col items-center gap-3 py-16 text-center">
          <span className="text-5xl">🛍️</span>
          <p className="font-semibold">Aucune commande pour l&apos;instant</p>
          <Link href="/" className="font-semibold text-primary">
            Découvrir les lives en cours
          </Link>
        </div>
      )}
      {groups.map((g) => (
        <section key={g.title} className="flex flex-col gap-2.5">
          <h2 className="text-sm font-bold uppercase tracking-wide text-muted-foreground">{g.title}</h2>
          {g.items.map((o) => (
            <OrderCard
              key={o.id}
              order={o}
              role="buyer"
              href={o.status === "cart" && o.payment_due_at ? `/commandes/${o.id}/paiement` : `/commandes/${o.id}`}
            />
          ))}
        </section>
      ))}
    </div>
  );
}

function ListSkeleton() {
  return (
    <div className="flex flex-col gap-2.5">
      {Array.from({ length: 3 }, (_, i) => (
        <Skeleton key={i} className="h-20 rounded-2xl" />
      ))}
    </div>
  );
}
