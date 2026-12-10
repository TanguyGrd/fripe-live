/**
 * Variables d'environnement + drapeaux de fonctionnalités.
 * Les variables NEXT_PUBLIC_* doivent être lues de façon statique pour être injectées côté client.
 */
export const APP_NAME = process.env.NEXT_PUBLIC_APP_NAME || "Fripe Live";

export const publicEnv = {
  appUrl: process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000",
  supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL || "",
  supabaseKey: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "",
  livekitUrl: process.env.NEXT_PUBLIC_LIVEKIT_URL || "",
  stripePublishableKey: process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY || "",
  vapidPublicKey: process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || "",
} as const;

/** Commission plateforme en points de base (800 = 8 %). Doit rester alignée sur orders.commission_bps. */
export const COMMISSION_BPS = 800;

/** Lecture d'une variable serveur obligatoire (erreur explicite si absente). */
export function requireServerEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Variable d'environnement manquante : ${name}`);
  return value;
}

export const serverFlags = {
  /** LiveKit configuré → vraie diffusion WebRTC ; sinon mode démo (webcam locale / vidéo en boucle). */
  get livekitEnabled() {
    return Boolean(process.env.LIVEKIT_API_KEY && process.env.LIVEKIT_API_SECRET && process.env.NEXT_PUBLIC_LIVEKIT_URL);
  },
  /** Stripe configuré → vrais paiements. */
  get stripeEnabled() {
    return Boolean(process.env.STRIPE_SECRET_KEY);
  },
  /**
   * Paiements simulés (sans Stripe) : autorisés en développement, ou en production
   * uniquement si ALLOW_DEMO_PAYMENTS=true (démo publique, jamais avec de vrais vendeurs).
   */
  get demoPaymentsAllowed() {
    return (
      !process.env.STRIPE_SECRET_KEY &&
      (process.env.NODE_ENV !== "production" || process.env.ALLOW_DEMO_PAYMENTS === "true")
    );
  },
};
