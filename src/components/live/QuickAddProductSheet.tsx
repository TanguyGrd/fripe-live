"use client";

import { useEffect, useState } from "react";
import { Camera, Gavel, Loader2, Pin, ShoppingBag } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { SIZE_FAMILIES, sizeTag, type SizeFamily } from "@/lib/domain/sizes";
import { CONDITIONS, type ItemCondition } from "@/lib/domain/conditions";
import { cn } from "@/lib/utils";

export type QuickAddValues = {
  title: string;
  brand: string;
  sizeTag: string;
  condition: ItemCondition;
  startPriceCents: number;
  saleMode: "fixed" | "auction";
  pinNow: boolean;
  photo: Blob | null;
};

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCapture: () => Promise<Blob | null>;
  onSubmit: (values: QuickAddValues) => Promise<boolean>;
  canPin: boolean;
};

const chip = (active: boolean) =>
  cn(
    "h-9 min-w-11 rounded-full border px-3 text-sm font-medium transition-colors",
    active ? "border-mint bg-mint text-black" : "border-white/15 bg-white/5 text-white",
  );

/** Ajout rapide d'article à la volée, pendant le live (≈ 10 secondes). */
export function QuickAddProductSheet({ open, onOpenChange, onCapture, onSubmit, canPin }: Props) {
  const [title, setTitle] = useState("");
  const [brand, setBrand] = useState("");
  const [family, setFamily] = useState<SizeFamily>("top");
  const [size, setSize] = useState("M");
  const [condition, setCondition] = useState<ItemCondition>("tres_bon_etat");
  const [price, setPrice] = useState("");
  const [saleMode, setSaleMode] = useState<"fixed" | "auction">("auction");
  const [pinNow, setPinNow] = useState(true);
  const [photo, setPhoto] = useState<Blob | null>(null);
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!photo) return;
    const url = URL.createObjectURL(photo);
    const t = setTimeout(() => setPhotoUrl(url), 0);
    return () => {
      clearTimeout(t);
      URL.revokeObjectURL(url);
    };
  }, [photo]);

  const priceCents = Math.round(Number(price.replace(",", ".")) * 100);
  const valid = title.trim().length >= 2 && Number.isFinite(priceCents) && priceCents >= 100;
  const sizes = SIZE_FAMILIES.find((f) => f.family === family)?.sizes ?? [];

  function reset() {
    setTitle("");
    setBrand("");
    setPrice("");
    setPhoto(null);
    setPhotoUrl(null);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!valid || submitting) return;
    setSubmitting(true);
    const ok = await onSubmit({
      title: title.trim(),
      brand: brand.trim(),
      sizeTag: sizeTag(family, size),
      condition,
      startPriceCents: priceCents,
      saleMode,
      pinNow: pinNow && canPin,
      photo,
    });
    setSubmitting(false);
    if (ok) {
      reset();
      onOpenChange(false);
    }
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent dark>
        <SheetHeader>
          <SheetTitle>Ajouter un article</SheetTitle>
          <SheetDescription>Il apparaît dans ta file. Épingle-le pour le montrer aux spectateurs.</SheetDescription>
        </SheetHeader>

        <form onSubmit={submit} className="flex flex-col gap-4">
          <div className="flex gap-3">
            <button
              type="button"
              onClick={async () => setPhoto(await onCapture())}
              className="flex size-20 shrink-0 flex-col items-center justify-center gap-1 overflow-hidden rounded-2xl border border-dashed border-white/25 bg-white/5 text-[11px] text-white/70"
            >
              {photoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element -- aperçu local (blob:)
                <img src={photoUrl} alt="Aperçu" className="size-full object-cover" />
              ) : (
                <>
                  <Camera className="size-5" /> Capturer
                </>
              )}
            </button>
            <div className="flex flex-1 flex-col gap-2">
              <Input
                autoFocus
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                maxLength={60}
                placeholder="Titre court (ex. Veste Carhartt)"
                aria-label="Titre court"
                className="border-white/15 bg-white/5 text-white placeholder:text-white/40"
              />
              <Input
                value={brand}
                onChange={(e) => setBrand(e.target.value)}
                maxLength={40}
                placeholder="Marque"
                aria-label="Marque"
                className="border-white/15 bg-white/5 text-white placeholder:text-white/40"
              />
            </div>
          </div>

          <fieldset className="flex min-w-0 flex-col gap-2">
            <Label asChild className="text-white/80">
              <legend>Taille</legend>
            </Label>
            <div className="no-scrollbar flex gap-1.5 overflow-x-auto">
              {SIZE_FAMILIES.map((f) => (
                <button
                  type="button"
                  key={f.family}
                  className={chip(family === f.family)}
                  onClick={() => {
                    setFamily(f.family);
                    setSize(f.sizes[Math.floor(f.sizes.length / 2)]);
                  }}
                >
                  {f.label}
                </button>
              ))}
            </div>
            <div className="no-scrollbar flex gap-1.5 overflow-x-auto">
              {sizes.map((s) => (
                <button type="button" key={s} className={chip(size === s)} onClick={() => setSize(s)}>
                  {s}
                </button>
              ))}
            </div>
          </fieldset>

          <fieldset className="flex min-w-0 flex-col gap-2">
            <Label asChild className="text-white/80">
              <legend>État</legend>
            </Label>
            <div className="flex flex-wrap gap-1.5">
              {CONDITIONS.map((c) => (
                <button type="button" key={c.value} className={chip(condition === c.value)} onClick={() => setCondition(c.value)}>
                  {c.short}
                </button>
              ))}
            </div>
          </fieldset>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setSaleMode("auction")}
              className={cn("flex h-14 flex-col items-center justify-center rounded-2xl border text-sm font-semibold", saleMode === "auction" ? "border-mint bg-mint/15 text-mint" : "border-white/15 text-white/80")}
            >
              <Gavel className="size-4" /> Enchère 30 s
            </button>
            <button
              type="button"
              onClick={() => setSaleMode("fixed")}
              className={cn("flex h-14 flex-col items-center justify-center rounded-2xl border text-sm font-semibold", saleMode === "fixed" ? "border-mint bg-mint/15 text-mint" : "border-white/15 text-white/80")}
            >
              <ShoppingBag className="size-4" /> Prix fixe
            </button>
          </div>

          <div className="flex items-center gap-3">
            <div className="relative flex-1">
              <Input
                inputMode="decimal"
                value={price}
                onChange={(e) => setPrice(e.target.value.replace(/[^\d,.]/g, ""))}
                placeholder={saleMode === "auction" ? "Prix de départ" : "Prix"}
                aria-label={saleMode === "auction" ? "Prix de départ en euros" : "Prix en euros"}
                className="h-12 border-white/15 bg-white/5 pr-8 text-lg font-semibold text-white placeholder:text-base placeholder:font-normal placeholder:text-white/40"
              />
              <span className="absolute top-1/2 right-3 -translate-y-1/2 text-white/60">€</span>
            </div>
            {canPin && (
              <label className="flex items-center gap-2 text-sm text-white/85">
                <input type="checkbox" checked={pinNow} onChange={(e) => setPinNow(e.target.checked)} className="size-4 accent-emerald-400" />
                <Pin className="size-4" /> Épingler
              </label>
            )}
          </div>

          <Button type="submit" size="lg" disabled={!valid || submitting}>
            {submitting && <Loader2 className="animate-spin" />}
            Ajouter{pinNow && canPin ? " et épingler" : ""}
          </Button>
        </form>
      </SheetContent>
    </Sheet>
  );
}
