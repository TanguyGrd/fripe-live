import "server-only";
import type Stripe from "stripe";
import { createAdminClient } from "@/lib/supabase/admin";
import { getStripeServer } from "@/lib/stripe/server";

/**
 * Recopie l'état du compte Connect dans profiles_private et active profiles.is_seller
 * dès que la capacité « transfers » est active (le vendeur peut alors recevoir ses virements).
 */
export async function syncConnectAccount(account: Stripe.Account) {
  const admin = createAdminClient();
  const transfersActive = account.capabilities?.transfers === "active";
  const { data: rows, error } = await admin
    .from("profiles_private")
    .update({
      stripe_charges_enabled: account.charges_enabled,
      stripe_payouts_enabled: account.payouts_enabled,
      stripe_details_submitted: account.details_submitted,
    })
    .eq("stripe_account_id", account.id)
    .select("id");
  if (error) throw error;
  for (const row of rows ?? []) {
    await admin
      .from("profiles")
      .update({ is_seller: transfersActive && account.details_submitted })
      .eq("id", row.id);
  }
  return { transfersActive, detailsSubmitted: account.details_submitted, payoutsEnabled: account.payouts_enabled };
}

/** Relecture immédiate au retour de l'onboarding (le webhook account.updated peut arriver après). */
export async function refreshConnectAccount(stripeAccountId: string) {
  const account = await getStripeServer().accounts.retrieve(stripeAccountId);
  return syncConnectAccount(account);
}
