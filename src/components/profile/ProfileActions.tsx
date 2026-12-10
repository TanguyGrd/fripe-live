"use client";

import { useCallback, useState } from "react";
import { useRouter } from "next/navigation";
import { Bell, ChevronRight, CreditCard, LogOut } from "lucide-react";
import { toast } from "sonner";
import { AddCardSheet } from "@/components/live/AddCardSheet";
import { createClient } from "@/lib/supabase/client";
import { enablePush } from "@/lib/push/client";

const row = "flex w-full items-center gap-3 px-4 py-3.5 text-left text-sm font-medium hover:bg-muted/60";

export function PaymentMethodRow({ hasCard }: { hasCard: boolean }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const onSaved = useCallback(() => {
    setOpen(false);
    router.refresh();
  }, [router]);
  return (
    <>
      <button className={row} onClick={() => setOpen(true)}>
        <CreditCard className="size-5 text-primary" />
        <span className="flex-1">Moyen de paiement</span>
        <span className="text-muted-foreground">{hasCard ? "Carte enregistrée ✓" : "Ajouter"}</span>
        <ChevronRight className="size-4 text-muted-foreground" />
      </button>
      <AddCardSheet open={open} onOpenChange={setOpen} onSaved={onSaved} />
    </>
  );
}

export function PushRow() {
  return (
    <button
      className={row}
      onClick={async () => {
        const ok = await enablePush().catch(() => false);
        if (ok) toast.success("Notifications activées 🔔");
        else toast.error("Notifications indisponibles (sur iPhone : installe d'abord l'app sur l'écran d'accueil)");
      }}
    >
      <Bell className="size-5 text-primary" />
      <span className="flex-1">Activer les notifications</span>
      <ChevronRight className="size-4 text-muted-foreground" />
    </button>
  );
}

export function SignOutRow() {
  const router = useRouter();
  return (
    <button
      className={`${row} text-destructive`}
      onClick={async () => {
        await createClient().auth.signOut();
        router.replace("/");
        router.refresh();
      }}
    >
      <LogOut className="size-5" />
      <span className="flex-1">Se déconnecter</span>
    </button>
  );
}
