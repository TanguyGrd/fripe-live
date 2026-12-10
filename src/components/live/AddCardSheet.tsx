"use client";

import { useEffect, useState } from "react";
import { Elements, PaymentElement, useElements, useStripe } from "@stripe/react-stripe-js";
import { CreditCard, Loader2, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { getStripe, stripeAppearance } from "@/lib/stripe/client";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSaved: () => void;
};

type SetupResponse = { mode: "stripe"; clientSecret: string } | { mode: "demo" } | { error: string };

/**
 * Carte obligatoire avant la 1re enchère / le 1er achat (SetupIntent, authentification forte unique).
 * Aucun débit maintenant : le paiement groupé a lieu à la fin du live.
 */
export function AddCardSheet({ open, onOpenChange, onSaved }: Props) {
  const [setup, setSetup] = useState<SetupResponse | null>(null);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    fetch("/api/stripe/setup-intent", { method: "POST" })
      .then((r) => r.json() as Promise<SetupResponse>)
      .then((data) => {
        if (cancelled) return;
        setSetup(data);
        if ("mode" in data && data.mode === "demo") {
          toast.success("Carte de démonstration enregistrée");
          onSaved();
        }
      })
      .catch(() => !cancelled && setSetup({ error: "Impossible de joindre le serveur de paiement." }));
    return () => {
      cancelled = true;
      setSetup(null);
    };
  }, [open, onSaved]);

  const stripe = getStripe();

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent dark>
        <SheetHeader>
          <SheetTitle className="flex items-center gap-2">
            <CreditCard className="size-5 text-mint" /> Ajoute ta carte
          </SheetTitle>
          <SheetDescription>
            Aucun débit maintenant. Tu paies une seule fois à la fin du live, avec un seul frais de port.
          </SheetDescription>
        </SheetHeader>

        {!setup && (
          <div className="flex justify-center py-8">
            <Loader2 className="size-6 animate-spin text-mint" />
          </div>
        )}
        {setup && "error" in setup && <p className="rounded-xl bg-live/20 p-3 text-sm">{setup.error}</p>}
        {setup && "mode" in setup && setup.mode === "demo" && (
          <p className="flex items-center gap-2 rounded-xl bg-mint/15 p-3 text-sm text-mint">
            <ShieldCheck className="size-4" /> Mode démo : carte fictive enregistrée, tu peux enchérir.
          </p>
        )}
        {setup && "mode" in setup && setup.mode === "stripe" && stripe && (
          <Elements stripe={stripe} options={{ clientSecret: setup.clientSecret, appearance: stripeAppearance, locale: "fr" }}>
            <SetupForm onSaved={onSaved} />
          </Elements>
        )}
        <p className="flex items-center justify-center gap-1.5 text-xs text-white/50">
          <ShieldCheck className="size-3.5" /> Paiement sécurisé par Stripe · fonds bloqués jusqu&apos;à réception
        </p>
      </SheetContent>
    </Sheet>
  );
}

function SetupForm({ onSaved }: { onSaved: () => void }) {
  const stripe = useStripe();
  const elements = useElements();
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!stripe || !elements) return;
    setBusy(true);
    const { error, setupIntent } = await stripe.confirmSetup({
      elements,
      redirect: "if_required",
      confirmParams: { return_url: window.location.href },
    });
    if (error) {
      toast.error(error.message ?? "Carte refusée");
      setBusy(false);
      return;
    }
    const res = await fetch("/api/stripe/setup-intent", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ setupIntentId: setupIntent?.id }),
    });
    setBusy(false);
    if (res.ok) {
      toast.success("Carte enregistrée ✓");
      onSaved();
    } else {
      toast.error("La carte n'a pas pu être enregistrée");
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <PaymentElement options={{ layout: "tabs", wallets: { applePay: "auto", googlePay: "auto" } }} />
      <Button type="submit" size="lg" disabled={!stripe || busy}>
        {busy && <Loader2 className="animate-spin" />} Enregistrer ma carte
      </Button>
    </form>
  );
}
