"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, CheckCircle2, Loader2, Printer, Tag, Truck } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import type { OrderStatus } from "@/lib/domain/order-status";

type Props = {
  role: "buyer" | "seller";
  order: { id: string; status: OrderStatus; label_url: string | null };
};

async function post(url: string, body?: unknown) {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? "Une erreur est survenue");
  return data;
}

/** Actions selon le rôle et le statut : confirmer la réception / litige (acheteur), étiquette / expédition (vendeur). */
export function OrderActions({ role, order }: Props) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [disputeOpen, setDisputeOpen] = useState(false);
  const [reason, setReason] = useState("");

  async function run(key: string, url: string, success: string, body?: unknown) {
    setBusy(key);
    try {
      await post(url, body);
      toast.success(success);
      router.refresh();
      return true;
    } catch (e) {
      toast.error((e as Error).message);
      return false;
    } finally {
      setBusy(null);
    }
  }

  const s = order.status;
  const spinner = (key: string) => busy === key && <Loader2 className="animate-spin" />;

  if (role === "seller") {
    return (
      <div className="flex flex-col gap-2">
        {s === "paid" && (
          <Button size="lg" variant="outline" disabled={!!busy} onClick={() => run("label", `/api/orders/${order.id}/label`, "Étiquette générée ✓")}>
            {spinner("label") || <Tag />} Générer l&apos;étiquette
          </Button>
        )}
        {order.label_url && ["label_generated", "paid"].includes(s) && (
          <Button size="lg" variant="outline" asChild>
            <a href={order.label_url} target="_blank" rel="noopener noreferrer">
              <Printer /> Imprimer l&apos;étiquette
            </a>
          </Button>
        )}
        {["paid", "label_generated"].includes(s) && (
          <Button size="lg" disabled={!!busy} onClick={() => run("ship", `/api/orders/${order.id}/ship`, "Colis marqué comme expédié 📦")}>
            {spinner("ship") || <Truck />} J&apos;ai déposé le colis
          </Button>
        )}
      </div>
    );
  }

  const canConfirm = s === "shipped" || s === "delivered";
  const canDispute = ["paid", "label_generated", "shipped", "delivered"].includes(s);
  if (!canConfirm && !canDispute) return null;

  return (
    <div className="flex flex-col gap-2">
      {canConfirm && (
        <Button
          size="xl"
          disabled={!!busy}
          onClick={() => run("confirm", `/api/orders/${order.id}/confirm`, "Merci ! Le vendeur va recevoir son paiement 🎉")}
        >
          {spinner("confirm") || <CheckCircle2 />} Tout est OK, je confirme la réception
        </Button>
      )}
      {canDispute && (
        <Button variant="ghost" onClick={() => setDisputeOpen(true)} className="text-muted-foreground">
          <AlertTriangle /> J&apos;ai un problème avec ma commande
        </Button>
      )}

      <Sheet open={disputeOpen} onOpenChange={setDisputeOpen}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle>Signaler un problème</SheetTitle>
            <SheetDescription>Le paiement du vendeur est gelé le temps que notre équipe examine ta demande.</SheetDescription>
          </SheetHeader>
          <form
            className="flex flex-col gap-3"
            onSubmit={async (e) => {
              e.preventDefault();
              if (await run("dispute", `/api/orders/${order.id}/dispute`, "Signalement envoyé", { reason })) setDisputeOpen(false);
            }}
          >
            <Label htmlFor="reason">Que se passe-t-il ?</Label>
            <textarea
              id="reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              required
              minLength={5}
              maxLength={400}
              rows={4}
              placeholder="Article non conforme, colis non reçu, taille différente…"
              className="rounded-xl border border-input bg-card p-3 text-base outline-none focus-visible:ring-[3px] focus-visible:ring-ring/30"
            />
            <Button type="submit" variant="destructive" size="lg" disabled={!!busy}>
              {spinner("dispute")} Envoyer le signalement
            </Button>
          </form>
        </SheetContent>
      </Sheet>
    </div>
  );
}
