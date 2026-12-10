"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Bell, BellRing, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";
import { enablePush } from "@/lib/push/client";

type Props = { liveId: string; initialReminded: boolean; loggedIn: boolean };

/** « Me rappeler » : inscription au rappel (notification push quand le live démarre). */
export function RemindMeButton({ liveId, initialReminded, loggedIn }: Props) {
  const router = useRouter();
  const [reminded, setReminded] = useState(initialReminded);
  const [busy, setBusy] = useState(false);

  async function toggle() {
    if (!loggedIn) {
      router.push(`/connexion?suivant=${encodeURIComponent("/")}`);
      return;
    }
    setBusy(true);
    const supabase = createClient();
    const { error } = reminded
      ? await supabase.from("live_reminders").delete().eq("live_id", liveId)
      : await supabase.from("live_reminders").insert({ live_id: liveId });
    setBusy(false);
    if (error && error.code !== "23505") {
      toast.error("Impossible d'enregistrer le rappel");
      return;
    }
    setReminded(!reminded);
    if (!reminded) {
      const push = await enablePush().catch(() => false);
      toast.success(push ? "On te prévient dès que le live commence 🔔" : "Rappel enregistré ✓");
    }
    router.refresh();
  }

  return (
    <Button size="sm" variant={reminded ? "outline" : "secondary"} onClick={toggle} disabled={busy} className="shrink-0">
      {busy ? <Loader2 className="animate-spin" /> : reminded ? <BellRing className="text-primary" /> : <Bell />}
      {reminded ? "Rappel activé" : "Me rappeler"}
    </Button>
  );
}
