import { createAdminClient } from "@/lib/supabase/admin";
import { isCronAuthorized, unauthorized } from "@/lib/cron";
import { cancelUnpaidOrder, markOrderPaid, settleExpiredCart } from "@/lib/orders/service";
import { getStripeServer } from "@/lib/stripe/server";
import { serverFlags } from "@/lib/env";

/**
 * Paniers non payés 24 h après la fin du live (toutes les 15 min) :
 * prélèvement automatique sur la carte enregistrée, sinon annulation et articles remis en invendus.
 * Les paiements restés « en attente » (3-D Secure abandonné) plus d'1 h après l'échéance sont annulés.
 */
async function handler(request: Request) {
  if (!isCronAuthorized(request)) return unauthorized();
  const admin = createAdminClient();
  const now = Date.now();

  const { data: carts } = await admin
    .from("orders")
    .select("*")
    .eq("status", "cart")
    .lte("payment_due_at", new Date(now).toISOString())
    .limit(50);

  const results = { paid: 0, pending: 0, cancelled: 0, failed: 0 };
  for (const order of carts ?? []) {
    try {
      results[await settleExpiredCart(order)]++;
    } catch (err) {
      results.failed++;
      console.warn(`[cron] expire-carts ${order.id}`, (err as Error).message);
    }
  }

  const { data: pending } = await admin
    .from("orders")
    .select("id, stripe_payment_intent_id")
    .eq("status", "pending_payment")
    .lte("payment_due_at", new Date(now - 3_600_000).toISOString())
    .limit(50);
  for (const order of pending ?? []) {
    try {
      if (serverFlags.stripeEnabled && order.stripe_payment_intent_id) {
        const pi = await getStripeServer().paymentIntents.retrieve(order.stripe_payment_intent_id);
        if (pi.status === "succeeded") {
          await markOrderPaid(order.id, pi);
          results.paid++;
          continue;
        }
        if (pi.status === "processing") continue;
      }
      await cancelUnpaidOrder(order.id, "Paiement non finalisé dans les délais");
      results.cancelled++;
    } catch (err) {
      results.failed++;
      console.warn(`[cron] expire-carts (pending) ${order.id}`, (err as Error).message);
    }
  }
  return Response.json(results);
}

export { handler as GET, handler as POST };
