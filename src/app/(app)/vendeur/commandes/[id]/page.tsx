import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import { PageHeader } from "@/components/layout/PageHeader";
import { OrderDetail } from "@/components/orders/OrderDetail";
import { UserRealtimeRefresh } from "@/components/orders/UserRealtimeRefresh";
import { Skeleton } from "@/components/ui/skeleton";
import { ORDER_DETAIL_SELECT, type OrderDetailData } from "@/lib/orders/queries";
import { getUser } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Vente" };

export default function SellerOrderPage({ params }: PageProps<"/vendeur/commandes/[id]">) {
  return (
    <>
      <PageHeader title="Détail de la vente" back="/vendeur" />
      <main className="mx-auto max-w-lg px-4 pb-6">
        <Suspense fallback={<Skeleton className="h-96 rounded-2xl" />}>
          <SellerOrder params={params} />
        </Suspense>
      </main>
    </>
  );
}

async function SellerOrder({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, user } = await getUser();
  if (!user) redirect(`/connexion?suivant=/vendeur/commandes/${id}`);
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const { data } = await supabase.from("orders").select(ORDER_DETAIL_SELECT).eq("id", id).eq("seller_id", user.id).maybeSingle();
  const order = data as unknown as OrderDetailData | null;
  if (!order) notFound();
  return (
    <>
      <UserRealtimeRefresh userId={user.id} />
      <OrderDetail order={order} role="seller" />
    </>
  );
}
