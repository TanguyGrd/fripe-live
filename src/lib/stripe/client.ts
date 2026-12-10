"use client";

// « pure » : Stripe.js n'est chargé qu'au premier appel (aucun script tiers en mode démo)
import { loadStripe } from "@stripe/stripe-js/pure";
import type { Stripe } from "@stripe/stripe-js";
import { publicEnv } from "@/lib/env";

let stripePromise: Promise<Stripe | null> | null = null;

/** Stripe.js chargé une seule fois, uniquement si la clé publique est configurée. */
export function getStripe() {
  if (!publicEnv.stripePublishableKey) return null;
  stripePromise ??= loadStripe(publicEnv.stripePublishableKey, { locale: "fr" });
  return stripePromise;
}

export const stripeAppearance = {
  theme: "night" as const,
  variables: {
    colorPrimary: "#6ee7b7",
    colorBackground: "#18181b",
    borderRadius: "14px",
    fontFamily: "system-ui, sans-serif",
  },
};
