import { z } from "zod";
import Stripe from "stripe";
import { getUser } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getStripeServer } from "@/lib/stripe/server";
import { markOrderPaid, orderMetadata, orderUrl, prepareCheckout } from "@/lib/orders/service";
import { RelayPointSchema } from "@/lib/shipping/schema";
import { APP_NAME, serverFlags } from "@/lib/env";
import { AppError, errorResponse, jsonError, readJson } from "@/lib/http";
import type { Order } from "@/types/app";

const Body = z.object({ orderId: z.uuid(), relayPoint: RelayPointSchema });

type CheckoutResult =
  | { status: "paid"; mode: "demo" | "stripe" }
  | { status: "requires_action"; clientSecret: string }
  | { status: "processing" };

/**
 * Paiement groupé du panier d'un live (articles + UN seul frais de port).
 *
 * Modèle « Separate charges and transfers » : l'acheteur paie la PLATEFORME (fonds en séquestre),
 * `transfer_group = order.id` ; le virement au vendeur (articles − 8 %) n'a lieu qu'à la
 * confirmation de réception (/api/orders/[id]/confirm).
 *
 * La carte enregistrée avant la 1re enchère est débitée en 1 clic. Si la banque exige une
 * authentification 3-D Secure, on renvoie `client_secret` et le navigateur appelle
 * stripe.handleNextAction() puis rappelle cette route pour finaliser.
 */
export async function POST(request: Request) {
  const { user } = await getUser();
  if (!user) return jsonError("Connecte-toi pour payer", 401);
  const parsed = Body.safeParse(await readJson(request));
  if (!parsed.success) return jsonError(parsed.error.issues[0]?.message ?? "Requête invalide");

  try {
    const admin = createAdminClient();
    const { data: order } = await admin.from("orders").select("*").eq("id", parsed.data.orderId).maybeSingle();
    if (!order || order.buyer_id !== user.id) throw new AppError("Commande introuvable", 404);

    if (!["cart", "pending_payment"].includes(order.status)) {
      return Response.json({ status: "paid", mode: serverFlags.stripeEnabled ? "stripe" : "demo" } satisfies CheckoutResult);
    }
    if (!order.payment_due_at) {
      throw new AppError("Le paiement ouvre à la fin du live (un seul envoi pour tous tes articles)", 409, "LIVE_NOT_ENDED");
    }

    const prepared = await prepareCheckout(admin, order, parsed.data.relayPoint);

    // ----- Mode démo (aucune clé Stripe, hors production) -----
    if (!serverFlags.stripeEnabled) {
      if (!serverFlags.demoPaymentsAllowed) throw new AppError("Paiements indisponibles pour le moment", 503);
      await markOrderPaid(prepared.id);
      return Response.json({ status: "paid", mode: "demo" } satisfies CheckoutResult);
    }

    // ----- Stripe -----
    const { data: pp } = await admin
      .from("profiles_private")
      .select("stripe_customer_id, default_payment_method_id")
      .eq("id", user.id)
      .single();
    if (!pp?.stripe_customer_id || !pp.default_payment_method_id) {
      throw new AppError("Ajoute une carte pour payer", 409, "PAYMENT_METHOD_REQUIRED");
    }

    const pi = await confirmPaymentIntent(prepared, pp.stripe_customer_id, pp.default_payment_method_id);
    await admin
      .from("orders")
      .update({ stripe_payment_intent_id: pi.id, status: "pending_payment" })
      .eq("id", prepared.id)
      .eq("status", "cart");

    return Response.json(await toResult(prepared.id, pi));
  } catch (err) {
    if (err instanceof Stripe.errors.StripeCardError) {
      // Carte refusée : le PaymentIntent reste réutilisable, l'acheteur peut changer de carte et réessayer.
      const piId = err.payment_intent?.id;
      if (piId) {
        await createAdminClient()
          .from("orders")
          .update({ stripe_payment_intent_id: piId })
          .eq("id", parsed.data.orderId)
          .is("stripe_payment_intent_id", null);
      }
      return jsonError(declineMessage(err.decline_code ?? err.code), 402, { code: "CARD_DECLINED" });
    }
    return errorResponse(err);
  }
}

/** Crée le PaymentIntent, ou réutilise celui de la commande (nouvel essai, retour 3-D Secure). */
async function confirmPaymentIntent(order: Order, customer: string, paymentMethod: string) {
  const stripe = getStripeServer();

  if (order.stripe_payment_intent_id) {
    const existing = await stripe.paymentIntents.retrieve(order.stripe_payment_intent_id);
    if (["succeeded", "processing", "requires_action", "requires_capture"].includes(existing.status)) return existing;
    if (existing.status !== "canceled") {
      return stripe.paymentIntents.update(existing.id, { amount: order.total_cents, payment_method: paymentMethod }).then(
        (pi) => stripe.paymentIntents.confirm(pi.id, { return_url: orderUrl(order.id) }),
      );
    }
  }

  return stripe.paymentIntents.create(
    {
      amount: order.total_cents,
      currency: order.currency,
      customer,
      payment_method: paymentMethod,
      allowed_payment_method_types: ["card"],
      confirm: true,
      return_url: orderUrl(order.id),
      transfer_group: order.id, // relie le paiement au futur Transfer vendeur
      description: `${APP_NAME} — commande ${order.reference}`,
      metadata: orderMetadata(order),
    },
    { idempotencyKey: `checkout_${order.id}_${order.total_cents}` },
  );
}

async function toResult(orderId: string, pi: Stripe.PaymentIntent): Promise<CheckoutResult> {
  switch (pi.status) {
    case "succeeded":
      // Le webhook fera la même chose : markOrderPaid est idempotent.
      await markOrderPaid(orderId, pi);
      return { status: "paid", mode: "stripe" };
    case "requires_action":
      return { status: "requires_action", clientSecret: pi.client_secret! };
    case "processing":
      return { status: "processing" };
    default:
      throw new AppError("Le paiement n'a pas abouti. Réessaie ou change de carte.", 402, "PAYMENT_FAILED");
  }
}

function declineMessage(code?: string | null) {
  switch (code) {
    case "insufficient_funds":
      return "Fonds insuffisants sur cette carte.";
    case "expired_card":
      return "Ta carte a expiré. Ajoute une nouvelle carte.";
    case "incorrect_cvc":
      return "Le code de sécurité est incorrect.";
    case "authentication_required":
      return "Ta banque demande une authentification : réessaie.";
    default:
      return "Ta carte a été refusée. Essaie une autre carte.";
  }
}
