"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ExternalLink, Loader2, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

async function openStripe(endpoint: string, router: ReturnType<typeof useRouter>) {
  const res = await fetch(endpoint, { method: "POST" });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.url) throw new Error(data.error ?? "Stripe est indisponible");
  if (data.mode === "demo") {
    router.push(data.url);
    router.refresh();
  } else {
    window.location.href = data.url; // Stripe (onboarding hébergé / tableau de bord Express)
  }
}

/** Onboarding Stripe Connect (vérification d'identité + IBAN, hébergés par Stripe). */
export function StripeConnectButton({ label = "Activer mon compte vendeur" }: { label?: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  return (
    <Button
      size="xl"
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        try {
          await openStripe("/api/stripe/connect/onboarding", router);
        } catch (e) {
          toast.error((e as Error).message);
          setBusy(false);
        }
      }}
    >
      {busy ? <Loader2 className="animate-spin" /> : <ShieldCheck />} {label}
    </Button>
  );
}

/** Lien vers le tableau de bord Stripe Express (virements, IBAN, documents). */
export function StripeDashboardButton() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  return (
    <Button
      variant="outline"
      size="sm"
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        try {
          await openStripe("/api/stripe/connect/dashboard", router);
        } catch (e) {
          toast.error((e as Error).message);
        } finally {
          setBusy(false);
        }
      }}
    >
      {busy ? <Loader2 className="animate-spin" /> : <ExternalLink />} Mes virements
    </Button>
  );
}
