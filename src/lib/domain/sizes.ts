/** Référentiel des tailles — même format que la base : « famille:taille ». */
export type SizeFamily = "top" | "bottom" | "shoes" | "accessory";

export const SIZE_FAMILIES: { family: SizeFamily; label: string; sizes: string[] }[] = [
  { family: "top", label: "Hauts", sizes: ["XS", "S", "M", "L", "XL", "XXL"] },
  { family: "bottom", label: "Pantalons", sizes: ["34", "36", "38", "40", "42", "44", "46", "48"] },
  { family: "shoes", label: "Chaussures", sizes: ["36", "37", "38", "39", "40", "41", "42", "43", "44", "45", "46"] },
  { family: "accessory", label: "Accessoires", sizes: ["TU"] },
];

export const sizeTag = (family: SizeFamily, size: string) => `${family}:${size}`;

export function parseSizeTag(tag: string): { family: SizeFamily; size: string } {
  const [family, size] = tag.split(":");
  return { family: family as SizeFamily, size };
}

/** « top:L » → « Taille L » ; « shoes:42 » → « Pointure 42 » ; « bottom:38 » → « Taille 38 » */
export function formatSize(tag: string | null | undefined): string {
  if (!tag) return "";
  const { family, size } = parseSizeTag(tag);
  if (family === "shoes") return `Pointure ${size}`;
  if (family === "accessory") return "Taille unique";
  return `Taille ${size}`;
}

/** Version courte pour les badges : « L », « 38 », « P42 », « TU ». */
export function shortSize(tag: string | null | undefined): string {
  if (!tag) return "";
  const { family, size } = parseSizeTag(tag);
  return family === "shoes" ? `P${size}` : size;
}
