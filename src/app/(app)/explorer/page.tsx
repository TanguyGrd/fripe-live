import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/layout/PageHeader";
import { CATEGORIES } from "@/lib/domain/categories";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Explorer" };

export default function ExplorerPage() {
  return (
    <>
      <PageHeader title="Explorer" />
      <main className="mx-auto grid max-w-lg grid-cols-2 gap-3 px-4">
        <Link href="/?filtre=ma-taille" className="col-span-2 rounded-2xl bg-secondary p-5 text-secondary-foreground">
          <p className="text-lg font-black">📏 À ma taille</p>
          <p className="text-sm text-white/70">Uniquement les lives qui ont des articles pour toi</p>
        </Link>
        {CATEGORIES.map((c) => (
          <Link
            key={c.value}
            href={`/?filtre=${c.value}`}
            className={cn("flex aspect-[4/3] flex-col justify-end rounded-2xl bg-gradient-to-br p-4 shadow-xs", c.gradient)}
          >
            <span className="text-3xl">{c.emoji}</span>
            <span className={cn("text-lg font-black", ["streetwear", "luxe"].includes(c.value) && "text-white")}>{c.label}</span>
          </Link>
        ))}
      </main>
    </>
  );
}
