import Link from "next/link";
import { cn } from "@/lib/utils";

export const FEED_FILTERS = [
  { value: "tous", label: "Tous" },
  { value: "ma-taille", label: "À ma taille" },
  { value: "vintage", label: "Vintage" },
  { value: "streetwear", label: "Streetwear" },
  { value: "luxe", label: "Luxe" },
] as const;

export type FeedFilter = (typeof FEED_FILTERS)[number]["value"];

export function FeedFilters({ active }: { active: FeedFilter }) {
  return (
    <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
      {FEED_FILTERS.map((f) => (
        <Link
          key={f.value}
          href={f.value === "tous" ? "/" : `/?filtre=${f.value}`}
          scroll={false}
          aria-current={active === f.value ? "true" : undefined}
          className={cn(
            "shrink-0 rounded-full border px-4 py-2 text-sm font-semibold transition-colors",
            active === f.value ? "border-secondary bg-secondary text-secondary-foreground" : "bg-card hover:bg-muted",
          )}
        >
          {f.value === "ma-taille" && "📏 "}
          {f.label}
        </Link>
      ))}
    </div>
  );
}
