"use client";

import { useState } from "react";
import { ListOrdered, Loader2, Plus, Power, Radio, Timer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import type { Product } from "@/types/app";

type Props = {
  status: "scheduled" | "live" | "ended" | "cancelled";
  pinned: Product | null;
  auctionRunning: boolean;
  productCount: number;
  busy: boolean;
  onGoLive: () => void;
  onEndLive: () => void;
  onAdd: () => void;
  onOpenQueue: () => void;
  onStartAuction: (productId: string) => void;
};

/** Studio vendeur : ajout rapide, file d'articles, chrono, fin du live. */
export function SellerToolbar(props: Props) {
  const { status, pinned, auctionRunning, productCount, busy } = props;
  const [confirmEnd, setConfirmEnd] = useState(false);

  if (status === "scheduled") {
    return (
      <div className="flex flex-col gap-2">
        <Button size="xl" className="w-full text-base" disabled={busy} onClick={props.onGoLive}>
          {busy ? <Loader2 className="animate-spin" /> : <Radio />} Passer en direct
        </Button>
        <div className="grid grid-cols-2 gap-2">
          <Button variant="glass" onClick={props.onAdd}>
            <Plus /> Préparer un article
          </Button>
          <Button variant="glass" onClick={props.onOpenQueue}>
            <ListOrdered /> Articles ({productCount})
          </Button>
        </div>
      </div>
    );
  }

  if (status !== "live") return null;
  const canStart = pinned?.sale_mode === "auction" && ["draft", "unsold"].includes(pinned.status);

  return (
    <>
      <div className="flex items-center gap-2">
        <Button variant="glass" size="icon" aria-label="Ajouter un article" onClick={props.onAdd}>
          <Plus className="size-5" />
        </Button>
        <Button variant="glass" size="icon" aria-label="Mes articles" className="relative" onClick={props.onOpenQueue}>
          <ListOrdered className="size-5" />
          <span className="absolute -top-1 -right-1 rounded-full bg-mint px-1.5 text-[10px] font-bold text-black">{productCount}</span>
        </Button>
        {canStart ? (
          <Button className="flex-1" size="lg" disabled={busy} onClick={() => pinned && props.onStartAuction(pinned.id)}>
            {busy ? <Loader2 className="animate-spin" /> : <Timer />} Lancer le chrono {pinned?.auction_duration_s} s
          </Button>
        ) : (
          <Button className="flex-1" size="lg" variant="glass" disabled={auctionRunning} onClick={props.onOpenQueue}>
            {auctionRunning ? "Enchère en cours…" : pinned ? "Épingler l'article suivant" : "Épingler un article"}
          </Button>
        )}
        <Button variant="destructive" size="icon" aria-label="Terminer le live" onClick={() => setConfirmEnd(true)}>
          <Power className="size-5" />
        </Button>
      </div>

      <Sheet open={confirmEnd} onOpenChange={setConfirmEnd}>
        <SheetContent dark>
          <SheetHeader>
            <SheetTitle>Terminer le live ?</SheetTitle>
            <SheetDescription>
              Les articles non vendus repassent en « invendu ». Les acheteurs reçoivent leur panier groupé à payer (24 h).
            </SheetDescription>
          </SheetHeader>
          <div className="grid grid-cols-2 gap-2">
            <Button variant="glass" onClick={() => setConfirmEnd(false)}>
              Continuer
            </Button>
            <Button
              variant="destructive"
              disabled={busy || auctionRunning}
              onClick={() => {
                props.onEndLive();
                setConfirmEnd(false);
              }}
            >
              {auctionRunning ? "Enchère en cours" : "Terminer"}
            </Button>
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}
