import { AlertTriangle, Check, XCircle } from "lucide-react";
import { ORDER_STEPS, STATUS_LABEL, stepIndex, type OrderStatus } from "@/lib/domain/order-status";
import { cn } from "@/lib/utils";

/** Payé → Étiquette générée → Expédié → Reçu et validé → Fonds débloqués */
export function OrderStatusTimeline({ status, cancelReason }: { status: OrderStatus; cancelReason?: string | null }) {
  if (status === "cancelled" || status === "refunded") {
    return (
      <div className="flex items-start gap-3 rounded-2xl bg-muted p-4 text-sm">
        <XCircle className="mt-0.5 size-5 shrink-0 text-muted-foreground" />
        <div>
          <p className="font-bold">{STATUS_LABEL[status]}</p>
          {cancelReason && <p className="text-muted-foreground">{cancelReason}</p>}
        </div>
      </div>
    );
  }
  if (status === "cart" || status === "pending_payment") {
    return (
      <p className="rounded-2xl bg-accent p-4 text-sm font-medium text-accent-foreground">
        {status === "cart" ? "Panier en attente de paiement" : "Paiement en cours de confirmation…"}
      </p>
    );
  }

  const current = stepIndex(status);
  return (
    <div className="flex flex-col gap-3">
      {status === "disputed" && (
        <div className="flex items-start gap-3 rounded-2xl bg-amber-50 p-4 text-sm text-amber-900">
          <AlertTriangle className="mt-0.5 size-5 shrink-0" />
          <div>
            <p className="font-bold">Litige en cours — fonds gelés</p>
            {cancelReason && <p>{cancelReason}</p>}
          </div>
        </div>
      )}
      <ol className="relative flex flex-col gap-4 pl-1">
        {ORDER_STEPS.map((step, i) => {
          const done = i <= current;
          const isCurrent = i === current;
          return (
            <li key={step.status} className="relative flex gap-3">
              {i < ORDER_STEPS.length - 1 && (
                <span className={cn("absolute left-[13px] top-7 h-[calc(100%-4px)] w-0.5", i < current ? "bg-primary" : "bg-border")} />
              )}
              <span
                className={cn(
                  "z-10 grid size-7 shrink-0 place-items-center rounded-full border-2 text-xs font-bold",
                  done ? "border-primary bg-primary text-white" : "border-border bg-card text-muted-foreground",
                  isCurrent && "ring-4 ring-primary/20",
                )}
              >
                {done ? <Check className="size-4" strokeWidth={3} /> : i + 1}
              </span>
              <div className="pt-0.5">
                <p className={cn("text-sm font-semibold", !done && "text-muted-foreground")}>
                  {step.label}
                  {step.status === "shipped" && status === "delivered" && " · disponible au point relais"}
                </p>
                {isCurrent && <p className="text-xs text-muted-foreground">{step.hint}</p>}
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
