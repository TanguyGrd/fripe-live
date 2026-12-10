import type { ShippingProvider } from "@/lib/shipping/types";
import type { RelayPoint } from "@/types/app";

const NAMES = ["Tabac Presse du Centre", "Carrefour City", "Pressing Éclair", "Fleuriste Les Lilas", "Relais Colis — Épicerie", "Librairie du Marché"];
const STREETS = ["rue de la République", "avenue Jean Jaurès", "place du Marché", "rue Victor Hugo", "boulevard Gambetta", "rue Pasteur"];

/** Fournisseur fictif (développement / démo) : points relais générés à partir du code postal. */
export const mockShippingProvider: ShippingProvider = {
  id: "mock",
  carrierName: "Mondial Relay (démo)",
  async searchRelayPoints({ postalCode, limit = 6 }) {
    const cp = /^\d{5}$/.test(postalCode) ? postalCode : "75001";
    return Array.from({ length: limit }, (_, i): RelayPoint => ({
      provider: "mock",
      id: `FR-${cp}-${String(i + 1).padStart(2, "0")}`,
      name: NAMES[i % NAMES.length],
      address: `${3 + i * 7} ${STREETS[i % STREETS.length]}`,
      postal_code: cp,
      city: "Ville démo",
      country: "FR",
      distance_m: 150 + i * 320,
      opening_hours: "Lun–Sam 9h–19h",
    }));
  },
  async createLabel({ orderReference }) {
    const tracking = `MR${orderReference.replace(/\W/g, "")}${Date.now().toString().slice(-6)}`;
    return {
      carrier: "Mondial Relay (démo)",
      trackingNumber: tracking,
      trackingUrl: `https://www.mondialrelay.fr/suivi-de-colis/?numeroExpedition=${tracking}`,
      labelUrl: `/api/shipping/label-demo?ref=${encodeURIComponent(orderReference)}`,
    };
  },
};
