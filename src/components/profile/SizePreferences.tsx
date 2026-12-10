"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";
import { SIZE_FAMILIES, sizeTag } from "@/lib/domain/sizes";
import { cn } from "@/lib/utils";

/** « Ma taille » : Hauts XS→XXL · Pantalons 34→48 · Chaussures 36→46 (filtre « À ma taille »). */
export function SizePreferences({ userId, initial }: { userId: string; initial: string[] }) {
  const router = useRouter();
  const [selected, setSelected] = useState(() => new Set(initial));
  const [busy, setBusy] = useState(false);

  function toggle(tag: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(tag)) next.delete(tag);
      else next.add(tag);
      return next;
    });
  }

  async function save() {
    setBusy(true);
    const { error } = await createClient()
      .from("profiles_private")
      .update({ fav_sizes: [...selected] })
      .eq("id", userId);
    setBusy(false);
    if (error) {
      toast.error("Enregistrement impossible");
      return;
    }
    toast.success("Tailles enregistrées ✓");
    router.push("/?filtre=ma-taille");
  }

  return (
    <div className="flex flex-col gap-6">
      {SIZE_FAMILIES.filter((f) => f.family !== "accessory").map((family) => (
        <fieldset key={family.family} className="flex min-w-0 flex-col gap-2.5">
          <legend className="mb-2 font-bold">{family.label}</legend>
          <div className="flex flex-wrap gap-2">
            {family.sizes.map((size) => {
              const tag = sizeTag(family.family, size);
              const on = selected.has(tag);
              return (
                <button
                  key={tag}
                  type="button"
                  onClick={() => toggle(tag)}
                  aria-pressed={on}
                  className={cn(
                    "flex h-11 min-w-12 items-center justify-center gap-1 rounded-xl border px-3 text-sm font-semibold transition-colors",
                    on ? "border-secondary bg-secondary text-mint" : "bg-card hover:bg-muted",
                  )}
                >
                  {on && <Check className="size-3.5" />}
                  {size}
                </button>
              );
            })}
          </div>
        </fieldset>
      ))}
      <Button size="lg" onClick={save} disabled={busy} className="sticky bottom-24">
        {busy && <Loader2 className="animate-spin" />} Enregistrer ({selected.size})
      </Button>
    </div>
  );
}
