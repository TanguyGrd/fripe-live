import "server-only";
import Stripe from "stripe";
import { requireServerEnv } from "@/lib/env";

let client: Stripe | null = null;

/** Client Stripe serveur (version d'API figée par le SDK installé). */
export function getStripeServer(): Stripe {
  client ??= new Stripe(requireServerEnv("STRIPE_SECRET_KEY"), {
    appInfo: { name: "Fripe Live", url: process.env.NEXT_PUBLIC_APP_URL },
    maxNetworkRetries: 2,
  });
  return client;
}
