import "server-only";
import type Stripe from "stripe";
import { createAdminClient } from "@/lib/supabase/admin";
import { getStripeServer } from "@/lib/stripe/server";

type Admin = ReturnType<typeof createAdminClient>;

/** Client Stripe de l'acheteur (créé une seule fois, clé d'idempotence par utilisateur). */
export async function ensureStripeCustomer(admin: Admin, user: { id: string; email?: string | null }) {
  const { data: pp, error } = await admin
    .from("profiles_private")
    .select("stripe_customer_id")
    .eq("id", user.id)
    .single();
  if (error) throw error;
  if (pp.stripe_customer_id) return pp.stripe_customer_id;

  const customer = await getStripeServer().customers.create(
    { email: user.email ?? undefined, metadata: { user_id: user.id } },
    { idempotencyKey: `customer_${user.id}` },
  );
  await admin
    .from("profiles_private")
    .update({ stripe_customer_id: customer.id })
    .eq("id", user.id)
    .is("stripe_customer_id", null);
  return customer.id;
}

/** Carte confirmée → moyen de paiement par défaut (client Stripe + profil). Idempotent. */
export async function saveDefaultPaymentMethod(si: Stripe.SetupIntent) {
  const pm = typeof si.payment_method === "string" ? si.payment_method : si.payment_method?.id;
  const customer = typeof si.customer === "string" ? si.customer : si.customer?.id;
  if (!pm || !customer) return;
  await getStripeServer().customers.update(customer, { invoice_settings: { default_payment_method: pm } });
  await createAdminClient()
    .from("profiles_private")
    .update({ default_payment_method_id: pm, has_payment_method: true })
    .eq("stripe_customer_id", customer);
}
