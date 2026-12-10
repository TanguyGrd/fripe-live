import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import { PageHeader } from "@/components/layout/PageHeader";
import { OrderDetail } from "@/components/orders/OrderDetail";
import { UserRealtimeRefresh } from "@/components/orders/UserRealtimeRefresh";
import { Skeleton } from "@/components/ui/skeleton";
import { ORDER_DETAIL_SELECT, type OrderDetailData } from "@/lib/orders/queries";
import { getUser } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Suivi de commande" };

export default function OrderPage({ params }: PageProps<"/commandes/[id]">) {
  return (
    <>
      <PageHeader title="Suivi de commande" back="/commandes" />
      <main className="mx-auto max-w-lg px-4 pb-6">
        <Suspense fallback={<Skeleton className="h-96 rounded-2xl" />}>
          <BuyerOrder params={params} />
        </Suspense>
      </main>
    </>
  );
}

async function BuyerOrder({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, user } = await getUser();
  if (!user) redirect(`/connexion?suivant=/commandes/${id}`);
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const { data } = await supabase.from("orders").select(ORDER_DETAIL_SELECT).eq("id", id).maybeSingle();
  const order = data as unknown as OrderDetailData | null;
  if (!order) notFound();
  if (order.seller_id === user.id && order.buyer_id !== user.id) redirect(`/vendeur/commandes/${id}`);
  return (
    <>
      <UserRealtimeRefresh userId={user.id} />
      <OrderDetail order={order} role="buyer" />
    </>
  );
}
