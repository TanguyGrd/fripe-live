import type { Enums } from "@/types/database.types";
import type { RelayPoint } from "@/types/app";

export type PackageSize = Enums<"package_size">;

export type LabelResult = {
  carrier: string;
  trackingNumber: string;
  trackingUrl: string;
  labelUrl: string;
};

/**
 * Contrat commun des transporteurs. Implémentations : mock (développement),
 * Mondial Relay (API « WSI4 » point relais) et Boxtal (multi-transporteurs).
 */
export interface ShippingProvider {
  readonly id: "mock" | "mondial_relay" | "boxtal";
  readonly carrierName: string;
  searchRelayPoints(params: { postalCode: string; country?: string; limit?: number }): Promise<RelayPoint[]>;
  createLabel(params: {
    orderReference: string;
    packageSize: PackageSize;
    weightGrams: number;
    relayPoint: RelayPoint;
    sender: { name: string; email?: string | null };
    recipient: { name: string; email?: string | null };
  }): Promise<LabelResult>;
}
