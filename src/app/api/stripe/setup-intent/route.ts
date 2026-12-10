import { z } from "zod";
import { getUser } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getStripeServer } from "@/lib/stripe/server";
import { ensureStripeCustomer, saveDefaultPaymentMethod } from "@/lib/stripe/customers";
import { serverFlags } from "@/lib/env";
import { errorResponse, jsonError, readJson } from "@/lib/http";

/**
 * POST : prépare l'enregistrement d'une carte (SetupIntent « off_session », SCA une seule fois).
 *        Sans Stripe en développement → carte fictive enregistrée ({ mode: "demo" }).
 */
export async function POST() {
  const { user } = await getUser();
  if (!user) return jsonError("Connecte-toi pour continuer", 401);
  const admin = createAdminClient();

  try {
    if (serverFlags.demoPaymentsAllowed) {
      await admin
        .from("profiles_private")
        .update({ has_payment_method: true, default_payment_method_id: "pm_demo" })
        .eq("id", user.id);
      return Response.json({ mode: "demo" });
    }
    if (!serverFlags.stripeEnabled) return jsonError("Paiements indisponibles pour le moment", 503);

    const customer = await ensureStripeCustomer(admin, user);
    const setupIntent = await getStripeServer().setupIntents.create({
      customer,
      usage: "off_session",
      allowed_payment_method_types: ["card"], // Apple Pay / Google Pay inclus (portefeuilles de type carte)
      metadata: { user_id: user.id },
    });
    return Response.json({ mode: "stripe", clientSecret: setupIntent.client_secret });
  } catch (err) {
    return errorResponse(err);
  }
}

const PutBody = z.object({ setupIntentId: z.string().startsWith("seti_") });

/** PUT : synchronise la carte après confirmSetup (le webhook setup_intent.succeeded fait de même). */
export async function PUT(request: Request) {
  const { user } = await getUser();
  if (!user) return jsonError("Connecte-toi pour continuer", 401);
  const parsed = PutBody.safeParse(await readJson(request));
  if (!parsed.success) return jsonError("Requête invalide");
  if (!serverFlags.stripeEnabled) return jsonError("Paiements indisponibles", 503);

  try {
    const admin = createAdminClient();
    const { data: pp } = await admin.from("profiles_private").select("stripe_customer_id").eq("id", user.id).single();
    const si = await getStripeServer().setupIntents.retrieve(parsed.data.setupIntentId);
    const customer = typeof si.customer === "string" ? si.customer : si.customer?.id;
    if (!pp?.stripe_customer_id || customer !== pp.stripe_customer_id) return jsonError("Carte introuvable", 404);
    if (si.status !== "succeeded") return jsonError("La carte n'a pas été confirmée", 409);
    await saveDefaultPaymentMethod(si);
    return Response.json({ ok: true });
  } catch (err) {
    return errorResponse(err);
  }
}
