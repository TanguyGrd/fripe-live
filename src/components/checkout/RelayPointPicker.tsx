"use client";

import { useState } from "react";
import { Loader2, MapPin, Search } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import type { RelayPoint } from "@/types/app";

type Props = { value: RelayPoint | null; onChange: (p: RelayPoint) => void };

/** Sélecteur de point relais (Mondial Relay / Boxtal via /api/shipping/relay-points). */
export function RelayPointPicker({ value, onChange }: Props) {
  const [cp, setCp] = useState(value?.postal_code ?? "");
  const [points, setPoints] = useState<RelayPoint[] | null>(null);
  const [loading, setLoading] = useState(false);

  async function search(e?: React.FormEvent) {
    e?.preventDefault();
    if (!/^\d{5}$/.test(cp)) {
      toast.error("Entre un code postal à 5 chiffres");
      return;
    }
    setLoading(true);
    const res = await fetch(`/api/shipping/relay-points?cp=${cp}`);
    const data = await res.json().catch(() => ({}));
    setLoading(false);
    if (!res.ok) {
      toast.error(data.error ?? "Recherche impossible");
      return;
    }
    setPoints(data.points);
  }

  return (
    <div className="flex flex-col gap-3">
      <form onSubmit={search} className="flex gap-2">
        <Input
          inputMode="numeric"
          maxLength={5}
          placeholder="Code postal"
          value={cp}
          onChange={(e) => setCp(e.target.value.replace(/\D/g, ""))}
          aria-label="Code postal"
        />
        <Button type="submit" variant="secondary" disabled={loading} aria-label="Rechercher">
          {loading ? <Loader2 className="animate-spin" /> : <Search />}
        </Button>
      </form>

      {value && !points && <RelayOption point={value} selected onSelect={() => {}} />}

      {points && (
        <ul className="flex max-h-80 flex-col gap-2 overflow-y-auto">
          {points.map((p) => (
            <li key={`${p.provider}-${p.id}`}>
              <RelayOption point={p} selected={value?.id === p.id} onSelect={() => onChange(p)} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function RelayOption({ point, selected, onSelect }: { point: RelayPoint; selected: boolean; onSelect: () => void }) {
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={selected}
      className={cn(
        "flex w-full items-start gap-3 rounded-2xl border bg-card p-3 text-left text-sm transition-colors",
        selected ? "border-primary ring-2 ring-primary/20" : "hover:bg-muted/60",
      )}
    >
      <MapPin className={cn("mt-0.5 size-5 shrink-0", selected ? "text-primary" : "text-muted-foreground")} />
      <span className="min-w-0 flex-1">
        <span className="block font-semibold">{point.name}</span>
        <span className="block text-muted-foreground">
          {point.address}, {point.postal_code} {point.city}
        </span>
        {point.opening_hours && <span className="block text-xs text-muted-foreground">{point.opening_hours}</span>}
      </span>
      {point.distance_m != null && (
        <span className="shrink-0 text-xs text-muted-foreground">
          {point.distance_m < 1000 ? `${point.distance_m} m` : `${(point.distance_m / 1000).toFixed(1).replace(".", ",")} km`}
        </span>
      )}
    </button>
  );
}
