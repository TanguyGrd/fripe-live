import { getUser } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getStripeServer } from "@/lib/stripe/server";
import { APP_NAME, publicEnv, serverFlags } from "@/lib/env";
import { errorResponse, jsonError } from "@/lib/http";

/**
 * Onboarding vendeur Stripe Connect (équivalent « Express ») :
 *  - compte créé une seule fois (clé d'idempotence par utilisateur), pays FR ;
 *  - Stripe collecte le KYC et fournit le tableau de bord Express ;
 *  - la plateforme paie les frais Stripe et porte le risque (séquestre + transferts) ;
 *  - capacité « transfers » uniquement : les paiements sont encaissés par la plateforme.
 * Renvoie l'URL de l'Account Link (à usage unique, expire en quelques minutes).
 */
export async function POST() {
  const { user } = await getUser();
  if (!user) return jsonError("Connecte-toi pour devenir vendeur", 401);
  const admin = createAdminClient();

  try {
    if (!serverFlags.stripeEnabled) {
      if (!serverFlags.demoPaymentsAllowed) return jsonError("Inscription vendeur indisponible", 503);
      // Mode démo : vendeur activé immédiatement, aucun KYC.
      await admin
        .from("profiles_private")
        .update({ stripe_charges_enabled: true, stripe_payouts_enabled: true, stripe_details_submitted: true })
        .eq("id", user.id);
      await admin.from("profiles").update({ is_seller: true }).eq("id", user.id);
      return Response.json({ mode: "demo", url: "/vendeur" });
    }

    const stripe = getStripeServer();
    const { data: pp } = await admin.from("profiles_private").select("stripe_account_id").eq("id", user.id).single();
    let accountId = pp?.stripe_account_id ?? null;

    if (!accountId) {
      const account = await stripe.accounts.create(
        {
          country: "FR",
          email: user.email ?? undefined,
          controller: {
            stripe_dashboard: { type: "express" },
            fees: { payer: "application" },
            losses: { payments: "application" },
            requirement_collection: "stripe",
          },
          capabilities: { transfers: { requested: true } },
          business_profile: {
            mcc: "5931", // Articles d'occasion / seconde main
            product_description: `Vente de vêtements de seconde main en direct sur ${APP_NAME}`,
          },
          settings: { payouts: { schedule: { interval: "daily" } } },
          metadata: { user_id: user.id },
        },
        { idempotencyKey: `connect_account_${user.id}` },
      );
      accountId = account.id;
      await admin
        .from("profiles_private")
        .update({ stripe_account_id: accountId })
        .eq("id", user.id)
        .is("stripe_account_id", null);
    }

    const link = await stripe.accountLinks.create({
      account: accountId,
      type: "account_onboarding",
      collection_options: { fields: "eventually_due" },
      refresh_url: `${publicEnv.appUrl}/vendeur/devenir-vendeur?relance=1`,
      return_url: `${publicEnv.appUrl}/vendeur/devenir-vendeur?retour=1`,
    });
    return Response.json({ mode: "stripe", url: link.url });
  } catch (err) {
    return errorResponse(err);
  }
}
