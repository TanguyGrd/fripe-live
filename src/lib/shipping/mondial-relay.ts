import type { ShippingProvider } from "@/lib/shipping/types";
import { requireServerEnv } from "@/lib/env";

/**
 * Adaptateur Mondial Relay — À BRANCHER avec vos identifiants marchand.
 * - Recherche de points relais : API « WSI4_PointRelais_Recherche » (ou l'API REST Mondial Relay si votre contrat y donne accès).
 * - Création d'étiquette : API « WSI2_CreationEtiquette » (expédition 24R / point relais → point relais).
 * Signature : MD5 majuscule de la concaténation des paramètres + clé privée (voir doc Mondial Relay).
 * Le reste de l'application ne dépend que de l'interface ShippingProvider.
 */
export function createMondialRelayProvider(): ShippingProvider {
  const enseigne = requireServerEnv("MONDIAL_RELAY_ENSEIGNE");
  requireServerEnv("MONDIAL_RELAY_PRIVATE_KEY");
  return {
    id: "mondial_relay",
    carrierName: "Mondial Relay",
    async searchRelayPoints() {
      throw new Error(`Mondial Relay (${enseigne}) : recherche de points relais à implémenter avec votre contrat.`);
    },
    async createLabel() {
      throw new Error(`Mondial Relay (${enseigne}) : création d'étiquette à implémenter avec votre contrat.`);
    },
  };
}
