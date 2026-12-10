import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { StatusBadge } from "@/components/orders/StatusBadge";
import { formatEUR } from "@/lib/format";
import type { OrderListData } from "@/lib/orders/queries";

/** Carte de commande (liste acheteur ou vendeur). */
export function OrderCard({ order, href, role }: { order: OrderListData; href: string; role: "buyer" | "seller" }) {
  const other = role === "buyer" ? order.seller : order.buyer;
  const toPay = role === "buyer" && order.status === "cart" && order.payment_due_at;
  return (
    <Link href={href} className="flex items-center gap-3 rounded-2xl border bg-card p-3 shadow-xs transition-colors hover:bg-muted/50">
      <div className="flex -space-x-3">
        {order.items.slice(0, 3).map((item) =>
          item.photo_url ? (
            // eslint-disable-next-line @next/next/no-img-element -- URL Storage dynamique
            <img key={item.id} src={item.photo_url} alt="" className="size-12 rounded-xl border-2 border-card object-cover" />
          ) : (
            <span key={item.id} className="grid size-12 place-items-center rounded-xl border-2 border-card bg-accent text-lg">
              👕
            </span>
          ),
        )}
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-bold">
          {order.item_count} article{order.item_count > 1 ? "s" : ""} · {formatEUR(role === "buyer" ? order.total_cents || order.items_total_cents : order.seller_payout_cents)}
        </p>
        <p className="truncate text-xs text-muted-foreground">
          {role === "buyer" ? "chez" : "pour"} @{other?.username} · {order.live?.title}
        </p>
        <div className="mt-1">
          <StatusBadge status={order.status} label={toPay ? "À payer" : undefined} />
        </div>
      </div>
      <ChevronRight className="size-5 text-muted-foreground" />
    </Link>
  );
}
