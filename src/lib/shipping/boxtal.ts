import type { ShippingProvider } from "@/lib/shipping/types";
import { requireServerEnv } from "@/lib/env";

/**
 * Adaptateur Boxtal — À BRANCHER (API Boxtal v3 : authentification par clé d'accès / secret).
 * - Points relais : endpoint de recherche des « parcel points » par code postal et transporteur.
 * - Étiquette : création d'une expédition puis récupération du document PDF.
 */
export function createBoxtalProvider(): ShippingProvider {
  requireServerEnv("BOXTAL_ACCESS_KEY");
  requireServerEnv("BOXTAL_SECRET_KEY");
  return {
    id: "boxtal",
    carrierName: "Boxtal",
    async searchRelayPoints() {
      throw new Error("Boxtal : recherche de points relais à implémenter avec vos identifiants.");
    },
    async createLabel() {
      throw new Error("Boxtal : création d'étiquette à implémenter avec vos identifiants.");
    },
  };
}
