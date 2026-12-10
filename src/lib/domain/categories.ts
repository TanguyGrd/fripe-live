import type { Enums } from "@/types/database.types";

export type LiveCategory = Enums<"live_category">;

export const CATEGORIES: { value: LiveCategory; label: string; emoji: string; gradient: string }[] = [
  { value: "vintage", label: "Vintage", emoji: "🧥", gradient: "from-amber-200 via-orange-200 to-rose-200" },
  { value: "streetwear", label: "Streetwear", emoji: "👟", gradient: "from-zinc-800 via-zinc-700 to-emerald-700" },
  { value: "luxe", label: "Luxe", emoji: "👜", gradient: "from-stone-900 via-stone-800 to-amber-700" },
  { value: "casual", label: "Casual", emoji: "👕", gradient: "from-sky-200 via-cyan-100 to-emerald-200" },
  { value: "sport", label: "Sport", emoji: "🏃", gradient: "from-lime-200 via-emerald-200 to-teal-300" },
  { value: "autre", label: "Autre", emoji: "🛍️", gradient: "from-emerald-100 via-teal-100 to-cyan-100" },
];

export const categoryMeta = (c: LiveCategory) => CATEGORIES.find((x) => x.value === c) ?? CATEGORIES[5];
