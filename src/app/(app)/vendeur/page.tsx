import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { CalendarPlus, Lock, Radio, Wallet } from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import { OrderCard } from "@/components/orders/OrderCard";
import { UserRealtimeRefresh } from "@/components/orders/UserRealtimeRefresh";
import { StripeDashboardButton } from "@/components/seller/StripeButtons";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { formatDateTime, formatEUR } from "@/lib/format";
import { ORDER_LIST_SELECT, type OrderListData } from "@/lib/orders/queries";
import { getUser } from "@/lib/supabase/server";
import type { OrderStatus } from "@/lib/domain/order-status";

export const metadata: Metadata = { title: "Espace vendeur" };

const ESCROW: OrderStatus[] = ["paid", "label_generated", "shipped", "delivered", "received", "disputed"];
const SOLD: OrderStatus[] = [...ESCROW, "funds_released"];

export default function SellerDashboardPage() {
  return (
    <>
      <PageHeader title="Espace vendeur">
        <StripeDashboardButton />
      </PageHeader>
      <main className="mx-auto max-w-lg px-4 pb-6">
        <Suspense fallback={<Skeleton className="h-96 rounded-2xl" />}>
          <Dashboard />
        </Suspense>
      </main>
    </>
  );
}

async function Dashboard() {
  const { supabase, user } = await getUser();
  if (!user) redirect("/connexion?suivant=/vendeur");
  const { data: profile } = await supabase.from("profiles").select("is_seller, sales_count").eq("id", user.id).single();
  if (!profile?.is_seller) redirect("/vendeur/devenir-vendeur");

  const [{ data: ordersData }, { data: lives }] = await Promise.all([
    supabase.from("orders").select(ORDER_LIST_SELECT).eq("seller_id", user.id).neq("status", "cart").order("created_at", { ascending: false }).limit(200),
    supabase.from("lives").select("id, title, status, scheduled_at, started_at, peak_viewers").eq("seller_id", user.id).neq("status", "cancelled").order("scheduled_at", { ascending: false }).limit(20),
  ]);
  const orders = (ordersData ?? []) as unknown as OrderListData[];
  const sum = (statuses: OrderStatus[], key: "seller_payout_cents" | "items_total_cents") =>
    orders.filter((o) => statuses.includes(o.status)).reduce((acc, o) => acc + o[key], 0);

  const escrow = sum(ESCROW, "seller_payout_cents");
  const released = sum(["funds_released"], "seller_payout_cents");
  const revenue = sum(SOLD, "items_total_cents");
  const itemsSold = orders.filter((o) => SOLD.includes(o.status)).reduce((acc, o) => acc + o.item_count, 0);
  const toShip = orders.filter((o) => o.status === "paid" || o.status === "label_generated");
  const running = lives?.find((l) => l.status === "live");

  return (
    <div className="flex flex-col gap-6">
      <UserRealtimeRefresh userId={user.id} />

      {running && (
        <Link href={`/live/${running.id}`} className="flex items-center gap-3 rounded-2xl bg-live p-4 text-white shadow-md">
          <Radio className="size-6 animate-live-pulse" />
          <span className="flex-1 font-bold">Tu es en direct : {running.title}</span>
          <span className="text-sm underline">Revenir au studio</span>
        </Link>
      )}

      <section className="grid grid-cols-2 gap-3">
        <div className="col-span-2 rounded-2xl bg-secondary p-4 text-secondary-foreground">
          <p className="flex items-center gap-2 text-sm text-white/70">
            <Wallet className="size-4 text-mint" /> Solde versé
          </p>
          <p className="text-3xl font-black">{formatEUR(released)}</p>
          <p className="mt-2 flex items-center gap-1.5 text-sm text-white/70">
            <Lock className="size-3.5" /> {formatEUR(escrow)} en séquestre (débloqué à la réception)
          </p>
        </div>
        <Stat label="Articles vendus" value={String(itemsSold)} />
        <Stat label="Chiffre d'affaires" value={formatEUR(revenue)} />
      </section>

      <Button asChild size="lg" variant="secondary">
        <Link href="/vendeur/lives/nouveau">
          <CalendarPlus className="text-mint" /> Programmer un live
        </Link>
      </Button>

      <section className="flex flex-col gap-2.5">
        <h2 className="flex items-center gap-2 font-bold">
          Commandes à expédier {toShip.length > 0 && <Badge variant="live">{toShip.length}</Badge>}
        </h2>
        {toShip.length ? (
          toShip.map((o) => <OrderCard key={o.id} order={o} role="seller" href={`/vendeur/commandes/${o.id}`} />)
        ) : (
          <p className="text-sm text-muted-foreground">Rien à expédier pour le moment ✓</p>
        )}
      </section>

      <section className="flex flex-col gap-2.5">
        <h2 className="font-bold">Mes lives</h2>
        {lives?.length ? (
          lives.map((l) => (
            <Link key={l.id} href={`/live/${l.id}`} className="flex items-center justify-between gap-3 rounded-2xl border bg-card p-3 text-sm">
              <span className="min-w-0">
                <span className="block truncate font-semibold">{l.title}</span>
                <span className="text-xs text-muted-foreground">
                  {l.status === "ended"
                    ? `Terminé${l.peak_viewers ? ` · pic de ${l.peak_viewers} spectateurs` : ""}`
                    : formatDateTime(l.started_at ?? l.scheduled_at)}
                </span>
              </span>
              {l.status === "live" ? (
                <Badge variant="live">En direct</Badge>
              ) : l.status === "scheduled" ? (
                <Badge variant="mint">Ouvrir le studio</Badge>
              ) : (
                <Badge variant="outline">Terminé</Badge>
              )}
            </Link>
          ))
        ) : (
          <p className="text-sm text-muted-foreground">Programme ton premier live pour commencer à vendre.</p>
        )}
      </section>

      {orders.length > toShip.length && (
        <section className="flex flex-col gap-2.5">
          <h2 className="font-bold">Toutes mes ventes</h2>
          {orders
            .filter((o) => !toShip.includes(o))
            .slice(0, 30)
            .map((o) => (
              <OrderCard key={o.id} order={o} role="seller" href={`/vendeur/commandes/${o.id}`} />
            ))}
        </section>
      )}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border bg-card p-4">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="text-xl font-bold">{value}</p>
    </div>
  );
}
