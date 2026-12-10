"use client";

import { useActionState, useState } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { CATEGORIES } from "@/lib/domain/categories";
import { SIZE_FAMILIES, sizeTag, formatSize } from "@/lib/domain/sizes";
import { cn } from "@/lib/utils";
import { createLive, type NewLiveState } from "@/app/(app)/vendeur/lives/nouveau/actions";

const chip = "rounded-full border px-3.5 py-2 text-sm font-semibold transition-colors";

export function NewLiveForm() {
  const [state, action, pending] = useActionState<NewLiveState, FormData>(createLive, null);
  const [category, setCategory] = useState("vintage");
  const [when, setWhen] = useState<"now" | "later">("now");
  const [isoDate, setIsoDate] = useState("");

  return (
    <form action={action} className="flex flex-col gap-5">
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="title">Titre du live</Label>
        <Input id="title" name="title" required minLength={3} maxLength={80} placeholder="ex. Vestes vintage 90s à partir de 5 €" />
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="description">Description (facultatif)</Label>
        <textarea
          id="description"
          name="description"
          maxLength={500}
          rows={3}
          placeholder="Marques, styles, tailles…"
          className="rounded-xl border border-input bg-card p-3 text-base outline-none focus-visible:ring-[3px] focus-visible:ring-ring/30"
        />
      </div>

      <fieldset className="flex min-w-0 flex-col gap-2">
        <legend className="mb-2 text-sm font-medium">Univers</legend>
        <input type="hidden" name="category" value={category} />
        <div className="flex flex-wrap gap-2">
          {CATEGORIES.map((c) => (
            <button
              key={c.value}
              type="button"
              onClick={() => setCategory(c.value)}
              aria-pressed={category === c.value}
              className={cn(chip, category === c.value ? "border-secondary bg-secondary text-mint" : "bg-card")}
            >
              {c.emoji} {c.label}
            </button>
          ))}
        </div>
      </fieldset>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="dominant_size">Taille dominante (facultatif)</Label>
        <select
          id="dominant_size"
          name="dominant_size"
          defaultValue=""
          className="h-11 rounded-xl border border-input bg-card px-3 text-base"
        >
          <option value="">Toutes tailles</option>
          {SIZE_FAMILIES.filter((f) => f.family !== "accessory").map((f) => (
            <optgroup key={f.family} label={f.label}>
              {f.sizes.map((s) => (
                <option key={s} value={sizeTag(f.family, s)}>
                  {formatSize(sizeTag(f.family, s))}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
      </div>

      <fieldset className="flex min-w-0 flex-col gap-2">
        <legend className="mb-2 text-sm font-medium">Quand ?</legend>
        <input type="hidden" name="when" value={when} />
        <input type="hidden" name="scheduled_at" value={when === "later" ? isoDate : ""} />
        <div className="grid grid-cols-2 gap-2">
          {(["now", "later"] as const).map((w) => (
            <button
              key={w}
              type="button"
              onClick={() => setWhen(w)}
              aria-pressed={when === w}
              className={cn(chip, "rounded-xl py-3", when === w ? "border-secondary bg-secondary text-mint" : "bg-card")}
            >
              {w === "now" ? "🔴 Maintenant" : "📅 Programmer"}
            </button>
          ))}
        </div>
        {when === "later" && (
          <Input
            type="datetime-local"
            required
            aria-label="Date et heure du live"
            onChange={(e) => setIsoDate(e.target.value ? new Date(e.target.value).toISOString() : "")}
          />
        )}
      </fieldset>

      {state?.error && <p className="rounded-xl bg-destructive/10 p-3 text-sm text-destructive">{state.error}</p>}

      <Button type="submit" size="xl" disabled={pending}>
        {pending && <Loader2 className="animate-spin" />}
        {when === "now" ? "Ouvrir le studio" : "Programmer le live"}
      </Button>
      <p className="text-center text-xs text-muted-foreground">
        Tu pourras préparer tes articles dans le studio avant de passer en direct.
      </p>
    </form>
  );
}
