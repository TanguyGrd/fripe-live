import Link from "next/link";
import { ExternalLink, MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";
import { OrderActions } from "@/components/orders/OrderActions";
import { OrderStatusTimeline } from "@/components/orders/OrderStatusTimeline";
import { StatusBadge } from "@/components/orders/StatusBadge";
import { conditionLabel } from "@/lib/domain/conditions";
import { formatSize } from "@/lib/domain/sizes";
import { formatDateTime, formatEUR } from "@/lib/format";
import type { OrderDetailData } from "@/lib/orders/queries";
import type { RelayPoint } from "@/types/app";

/** Détail d'une commande, vue acheteur ou vendeur (montants vendeur : commission 8 % et versement). */
export function OrderDetail({ order, role }: { order: OrderDetailData; role: "buyer" | "seller" }) {
  const relay = order.relay_point as unknown as RelayPoint | null;
  const other = role === "buyer" ? order.seller : order.buyer;
  const toPay = role === "buyer" && order.status === "cart" && order.payment_due_at;

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-center justify-between">
        <div>
          <p className="font-mono text-xs text-muted-foreground">{order.reference}</p>
          <p className="text-sm">
            {role === "buyer" ? "Vendu par" : "Acheté par"} <span className="font-semibold">@{other?.username}</span>
          </p>
        </div>
        <StatusBadge status={order.status} label={toPay ? "À payer" : undefined} />
      </div>

      {toPay && (
        <div className="flex flex-col gap-2 rounded-2xl bg-secondary p-4 text-secondary-foreground">
          <p className="font-bold">Ton panier t&apos;attend 🛍️</p>
          <p className="text-sm text-white/70">À régler avant le {formatDateTime(order.payment_due_at!)} — sinon prélèvement automatique sur ta carte enregistrée.</p>
          <Button asChild size="lg" className="mt-1">
            <Link href={`/commandes/${order.id}/paiement`}>Payer mon panier</Link>
          </Button>
        </div>
      )}
      {role === "buyer" && order.status === "cart" && !order.payment_due_at && (
        <p className="rounded-2xl bg-accent p-4 text-sm text-accent-foreground">
          Le live est encore en cours : continue tes achats, tu paieras tout en une fois à la fin (un seul frais de port).
        </p>
      )}

      <OrderStatusTimeline status={order.status} cancelReason={order.cancel_reason} />
      <OrderActions role={role} order={{ id: order.id, status: order.status, label_url: order.label_url }} />

      {(relay || order.tracking_number) && (
        <section className="rounded-2xl border bg-card p-4 text-sm">
          {relay && (
            <div className="flex gap-3">
              <MapPin className="mt-0.5 size-5 shrink-0 text-primary" />
              <div>
                <p className="font-semibold">{relay.name}</p>
                <p className="text-muted-foreground">
                  {relay.address}, {relay.postal_code} {relay.city}
                </p>
              </div>
            </div>
          )}
          {order.tracking_number && (
            <p className="mt-3 flex items-center justify-between gap-2 border-t pt-3">
              <span>
                {order.carrier} · <span className="font-mono">{order.tracking_number}</span>
              </span>
              {order.tracking_url && (
                <a href={order.tracking_url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1 font-semibold text-primary">
                  Suivre <ExternalLink className="size-3.5" />
                </a>
              )}
            </p>
          )}
        </section>
      )}

      <section className="rounded-2xl border bg-card">
        <ul className="divide-y">
          {order.items.map((item) => (
            <li key={item.id} className="flex items-center gap-3 p-3">
              {item.photo_url ? (
                // eslint-disable-next-line @next/next/no-img-element -- URL Storage dynamique
                <img src={item.photo_url} alt="" className="size-14 rounded-xl object-cover" />
              ) : (
                <span className="grid size-14 place-items-center rounded-xl bg-accent text-xl">👕</span>
              )}
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold">
                  {item.title}
                  {item.brand && <span className="font-normal text-muted-foreground"> · {item.brand}</span>}
                </p>
                <p className="text-xs text-muted-foreground">
                  {formatSize(item.size_tag)} · {conditionLabel(item.condition)}
                </p>
              </div>
              <p className="text-sm font-bold">{formatEUR(item.price_cents)}</p>
            </li>
          ))}
        </ul>
        <dl className="flex flex-col gap-1.5 border-t p-4 text-sm">
          <div className="flex justify-between">
            <dt className="text-muted-foreground">Articles ({order.item_count})</dt>
            <dd>{formatEUR(order.items_total_cents)}</dd>
          </div>
          {role === "buyer" ? (
            <>
              <div className="flex justify-between">
                <dt className="text-muted-foreground">Livraison en point relais (1 seul envoi)</dt>
                <dd>{order.shipping_cents ? formatEUR(order.shipping_cents) : "au paiement"}</dd>
              </div>
              <div className="flex justify-between text-base font-bold">
                <dt>Total</dt>
                <dd>{formatEUR(order.total_cents)}</dd>
              </div>
            </>
          ) : (
            <>
              <div className="flex justify-between">
                <dt className="text-muted-foreground">Commission ({order.commission_bps / 100} %)</dt>
                <dd>−{formatEUR(order.platform_fee_cents)}</dd>
              </div>
              <div className="flex justify-between text-base font-bold">
                <dt>Tu reçois</dt>
                <dd className="text-primary">{formatEUR(order.seller_payout_cents)}</dd>
              </div>
              <p className="text-xs text-muted-foreground">Versé dès que l&apos;acheteur confirme la réception (ou automatiquement 48 h après livraison).</p>
            </>
          )}
        </dl>
      </section>
    </div>
  );
}
