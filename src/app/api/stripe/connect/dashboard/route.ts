import { getUser } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getStripeServer } from "@/lib/stripe/server";
import { serverFlags } from "@/lib/env";
import { errorResponse, jsonError } from "@/lib/http";

/** Lien de connexion au tableau de bord Stripe Express du vendeur (virements, IBAN, justificatifs). */
export async function POST() {
  const { user } = await getUser();
  if (!user) return jsonError("Connecte-toi", 401);
  if (!serverFlags.stripeEnabled) return Response.json({ mode: "demo", url: "/vendeur" });

  try {
    const { data: pp } = await createAdminClient()
      .from("profiles_private")
      .select("stripe_account_id, stripe_details_submitted")
      .eq("id", user.id)
      .single();
    if (!pp?.stripe_account_id || !pp.stripe_details_submitted) {
      return jsonError("Termine d'abord ton inscription vendeur", 409, { code: "ONBOARDING_REQUIRED" });
    }
    const link = await getStripeServer().accounts.createLoginLink(pp.stripe_account_id);
    return Response.json({ mode: "stripe", url: link.url });
  } catch (err) {
    return errorResponse(err);
  }
}
