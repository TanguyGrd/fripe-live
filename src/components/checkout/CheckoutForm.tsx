"use client";

import { useCallback, useState } from "react";
import { useRouter } from "next/navigation";
import { CreditCard, Loader2, Lock, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { RelayPointPicker } from "@/components/checkout/RelayPointPicker";
import { AddCardSheet } from "@/components/live/AddCardSheet";
import { getStripe } from "@/lib/stripe/client";
import { formatEUR } from "@/lib/format";
import type { RelayPoint } from "@/types/app";

type Props = {
  orderId: string;
  itemsCents: number;
  shippingCents: number;
  defaultRelay: RelayPoint | null;
  hasPaymentMethod: boolean;
};

type CheckoutResponse =
  | { status: "paid"; mode: string }
  | { status: "requires_action"; clientSecret: string }
  | { status: "processing" };

class CheckoutError extends Error {
  constructor(message: string, readonly code?: string) {
    super(message);
  }
}

/**
 * Paiement en 1 clic avec la carte enregistrée pendant le live (3-D Secure géré si la banque le demande).
 */
export function CheckoutForm({ orderId, itemsCents, shippingCents, defaultRelay, hasPaymentMethod }: Props) {
  const router = useRouter();
  const [relay, setRelay] = useState<RelayPoint | null>(defaultRelay);
  const [busy, setBusy] = useState(false);
  const [cardOpen, setCardOpen] = useState(false);
  const [hasCard, setHasCard] = useState(hasPaymentMethod);
  const total = itemsCents + shippingCents;

  async function postCheckout(): Promise<CheckoutResponse> {
    const res = await fetch("/api/stripe/checkout", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ orderId, relayPoint: relay }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new CheckoutError(data.error ?? "Le paiement a échoué", data.code);
    return data;
  }

  async function pay() {
    if (!relay) {
      toast.error("Choisis d'abord un point relais");
      return;
    }
    if (!hasCard) {
      setCardOpen(true);
      return;
    }
    setBusy(true);
    try {
      let result = await postCheckout();
      if (result.status === "requires_action") {
        const stripe = await getStripe();
        if (!stripe) throw new CheckoutError("Paiement sécurisé indisponible");
        const { error } = await stripe.handleNextAction({ clientSecret: result.clientSecret });
        if (error) throw new CheckoutError(error.message ?? "Authentification refusée", "CARD_DECLINED");
        result = await postCheckout();
      }
      toast.success(result.status === "paid" ? "Paiement confirmé 🎉" : "Paiement en cours de validation…");
      router.push(`/commandes/${orderId}`);
      router.refresh();
    } catch (e) {
      const err = e as CheckoutError;
      toast.error(err.message);
      if (err.code === "PAYMENT_METHOD_REQUIRED" || err.code === "CARD_DECLINED") setCardOpen(true);
    } finally {
      setBusy(false);
    }
  }

  const onCardSaved = useCallback(() => {
    setHasCard(true);
    setCardOpen(false);
    toast.success("Carte enregistrée, tu peux payer");
  }, []);

  return (
    <div className="flex flex-col gap-6">
      <section className="flex flex-col gap-3">
        <h2 className="font-bold">1. Point relais</h2>
        <RelayPointPicker value={relay} onChange={setRelay} />
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="font-bold">2. Paiement</h2>
        <div className="flex items-center justify-between rounded-2xl border bg-card p-3 text-sm">
          <span className="flex items-center gap-2">
            <CreditCard className="size-5 text-primary" />
            {hasCard ? "Carte enregistrée" : "Aucune carte enregistrée"}
          </span>
          <Button variant="link" size="sm" onClick={() => setCardOpen(true)}>
            {hasCard ? "Changer" : "Ajouter"}
          </Button>
        </div>
        <dl className="flex flex-col gap-1.5 rounded-2xl bg-muted p-4 text-sm">
          <div className="flex justify-between">
            <dt>Articles</dt>
            <dd>{formatEUR(itemsCents)}</dd>
          </div>
          <div className="flex justify-between">
            <dt>Livraison · 1 seul envoi pour tout le live</dt>
            <dd>{formatEUR(shippingCents)}</dd>
          </div>
          <div className="mt-1 flex justify-between border-t border-border pt-2 text-base font-bold">
            <dt>Total</dt>
            <dd>{formatEUR(total)}</dd>
          </div>
        </dl>
      </section>

      <div className="sticky bottom-[calc(4rem+env(safe-area-inset-bottom))] -mx-4 flex flex-col gap-2 bg-gradient-to-t from-background from-70% to-transparent px-4 pt-6 pb-3">
        <Button size="xl" onClick={pay} disabled={busy} className="shadow-lg shadow-emerald-900/20">
          {busy ? <Loader2 className="animate-spin" /> : <Lock />} Payer {formatEUR(total)}
        </Button>
        <p className="flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
          <ShieldCheck className="size-3.5 text-primary" /> Fonds bloqués jusqu&apos;à ce que tu confirmes la réception
        </p>
      </div>

      <AddCardSheet open={cardOpen} onOpenChange={setCardOpen} onSaved={onCardSaved} />
    </div>
  );
}
