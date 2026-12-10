import { Suspense } from "react";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { LiveRoom } from "@/components/live/LiveRoom";
import { getUser } from "@/lib/supabase/server";
import type { Viewer } from "@/types/app";

export const metadata: Metadata = { title: "Live" };

export default function LivePage({ params }: PageProps<"/live/[id]">) {
  return (
    <Suspense fallback={<LiveSkeleton />}>
      <LiveLoader params={params} />
    </Suspense>
  );
}

function LiveSkeleton() {
  return (
    <div className="fixed inset-0 flex items-center justify-center bg-zinc-950">
      <div className="size-12 animate-spin rounded-full border-4 border-white/10 border-t-mint" />
    </div>
  );
}

/** Charge l'état initial de la salle puis passe la main au client (temps réel). */
async function LiveLoader({ params }: { params: PageProps<"/live/[id]">["params"] }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const { supabase, user } = await getUser();

  const { data: live } = await supabase
    .from("lives")
    .select("*, seller:profiles!lives_seller_id_fkey(id, username, display_name, avatar_url)")
    .eq("id", id)
    .maybeSingle();
  if (!live || !live.seller) notFound();

  const isSeller = user?.id === live.seller_id;
  const { seller, ...liveRow } = live;

  const [productsRes, messagesRes, meRes, privRes, cartRes] = await Promise.all([
    // RLS : le vendeur voit ses brouillons, les spectateurs seulement les articles montrés
    supabase.from("products").select("*").eq("live_id", id).order("position"),
    supabase.from("chat_messages").select("*").eq("live_id", id).order("id", { ascending: false }).limit(40),
    user ? supabase.from("profiles").select("username").eq("id", user.id).single() : Promise.resolve({ data: null }),
    user ? supabase.from("profiles_private").select("has_payment_method").eq("id", user.id).single() : Promise.resolve({ data: null }),
    user && !isSeller
      ? supabase
          .from("orders")
          .select("*")
          .eq("live_id", id)
          .eq("buyer_id", user.id)
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle()
      : Promise.resolve({ data: null }),
  ]);

  const viewer: Viewer | null =
    user && meRes.data
      ? { id: user.id, username: meRes.data.username, hasPaymentMethod: Boolean(privRes.data?.has_payment_method) }
      : null;

  return (
    <LiveRoom
      role={isSeller ? "seller" : "viewer"}
      initialLive={liveRow}
      seller={seller}
      initialProducts={productsRes.data ?? []}
      initialMessages={(messagesRes.data ?? []).reverse()}
      initialCart={cartRes.data ?? null}
      viewer={viewer}
    />
  );
}
