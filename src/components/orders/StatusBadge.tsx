import { STATUS_LABEL, type OrderStatus } from "@/lib/domain/order-status";
import { cn } from "@/lib/utils";

const TONE: Partial<Record<OrderStatus, string>> = {
  cart: "bg-amber-100 text-amber-900",
  pending_payment: "bg-amber-100 text-amber-900",
  disputed: "bg-amber-100 text-amber-900",
  cancelled: "bg-muted text-muted-foreground",
  refunded: "bg-muted text-muted-foreground",
  funds_released: "bg-secondary text-mint",
};

export function StatusBadge({ status, label }: { status: OrderStatus; label?: string }) {
  return (
    <span className={cn("rounded-full px-2.5 py-1 text-xs font-semibold", TONE[status] ?? "bg-accent text-accent-foreground")}>
      {label ?? STATUS_LABEL[status]}
    </span>
  );
}
