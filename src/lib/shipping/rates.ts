import type { PackageSize } from "@/lib/shipping/types";

/**
 * Grille de frais de port facturés à l'acheteur (UN seul envoi par live).
 * ⚠️ Valeurs indicatives : alignez-les sur votre contrat Mondial Relay / Boxtal.
 */
export const SHIPPING_RATES_CENTS: Record<PackageSize, number> = {
  small: 349, // ≤ 500 g (t-shirt, accessoire)
  medium: 499, // ≤ 2 kg (jean, pull, veste légère)
  large: 749, // ≤ 5 kg (manteau, chaussures, plusieurs pièces)
};

export const PACKAGE_WEIGHT_GRAMS: Record<PackageSize, number> = { small: 500, medium: 2000, large: 5000 };

const ORDER: PackageSize[] = ["small", "medium", "large"];

/** Colis du panier groupé : le plus grand format, +1 cran au-delà de 3 articles. */
export function packageForItems(sizes: PackageSize[]): PackageSize {
  if (sizes.length === 0) return "small";
  let rank = Math.max(...sizes.map((s) => ORDER.indexOf(s)));
  if (sizes.length > 3) rank = Math.min(rank + 1, ORDER.length - 1);
  return ORDER[rank];
}

export function shippingQuote(sizes: PackageSize[]) {
  const pkg = packageForItems(sizes);
  return { packageSize: pkg, shippingCents: SHIPPING_RATES_CENTS[pkg], weightGrams: PACKAGE_WEIGHT_GRAMS[pkg] };
}
