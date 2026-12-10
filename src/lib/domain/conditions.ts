import type { Enums } from "@/types/database.types";

export type ItemCondition = Enums<"item_condition">;

export const CONDITIONS: { value: ItemCondition; label: string; short: string }[] = [
  { value: "neuf_avec_etiquette", label: "Neuf avec étiquette", short: "Neuf avec étiquette" },
  { value: "neuf_sans_etiquette", label: "Neuf sans étiquette", short: "Neuf" },
  { value: "tres_bon_etat", label: "Très bon état", short: "Très bon état" },
  { value: "bon_etat", label: "Bon état", short: "Bon état" },
  { value: "satisfaisant", label: "Satisfaisant", short: "Satisfaisant" },
];

export const conditionLabel = (c: ItemCondition | null | undefined) =>
  CONDITIONS.find((x) => x.value === c)?.label ?? "";
