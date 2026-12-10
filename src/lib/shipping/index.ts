import "server-only";
import type { ShippingProvider } from "@/lib/shipping/types";
import { mockShippingProvider } from "@/lib/shipping/mock";
import { createMondialRelayProvider } from "@/lib/shipping/mondial-relay";
import { createBoxtalProvider } from "@/lib/shipping/boxtal";

/** Transporteur actif selon SHIPPING_PROVIDER (mock par défaut). */
export function getShippingProvider(): ShippingProvider {
  switch (process.env.SHIPPING_PROVIDER) {
    case "mondial_relay":
      return createMondialRelayProvider();
    case "boxtal":
      return createBoxtalProvider();
    default:
      return mockShippingProvider;
  }
}
