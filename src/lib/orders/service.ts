import "server-only";
import { after } from "next/server";
import type Stripe from "stripe";
import { createAdminClient } from "@/lib/supabase/admin";
import { getStripeServer } from "@/lib/stripe/server";
import { getShippingProvider } from "@/lib/shipping";
import { PACKAGE_WEIGHT_GRAMS, shippingQuote } from "@/lib/shipping/rates";
import { sendPushToUsers, type PushPayload } from "@/lib/push/web-push";
import { APP_NAME, publicEnv, serverFlags } from "@/lib/env";
import { formatEUR } from "@/lib/format";
import { AppError } from "@/lib/http";
import type { Json } from "@/types/database";
import type { Order, RelayPoint } from "@/types/app";

/**
 * Logique serveur des commandes (client service_role). Chaque transition passe par une
 * mise à jour CONDITIONNELLE sur le statut attendu : deux appels concurrents (webhook Stripe +
 * retour navigateur, cron + clic acheteur…) ne produisent jamais deux effets.
 * Le trigger SQL tg_orders_transition garantit en plus que seules les transitions prévues passent.
 */

type Admin = ReturnType<typeof createAdminClient>;

function notifyLater(userIds: string[], payload: PushPayload) {
  after(() => sendPushToUsers(userIds, payload).catch((e) => console.warn("[push]", e)));
}

async function loadOrder(admin: Admin, orderId: string) {
  const { data, error } = await admin.from("orders").select("*").eq("id", orderId).maybeSingle();
  if (error) throw error;
  if (!data) throw new AppError("Commande introuvable", 404);
  return data;
}

/** Point relais + frais de port (un seul envoi pour tout le panier du live). */
export async function prepareCheckout(admin: Admin, order: Order, relayPoint: RelayPoint) {
  const { data: items, error } = await admin.from("order_items").select("package_size").eq("order_id", order.id);
  if (error) throw error;
  if (!items?.length) throw new AppError("Ce panier est vide", 409);
  const quote = shippingQuote(items.map((i) => i.package_size));

  const { data: updated, error: upErr } = await admin
    .from("orders")
    .update({ relay_point: relayPoint as unknown as Json, shipping_cents: quote.shippingCents })
    .eq("id", order.id)
    .in("status", ["cart", "pending_payment"])
    .select("*")
    .maybeSingle();
  if (upErr) throw upErr;
  if (!updated) throw new AppError("Cette commande ne peut plus être modifiée", 409);

  // Mémorise le relais pour les prochains achats (et le prélèvement automatique à 24 h)
  await admin
    .from("profiles_private")
    .update({ default_relay_point: relayPoint as unknown as Json })
    .eq("id", order.buyer_id);
  return updated;
}

/**
 * Commande payée (webhook payment_intent.succeeded, retour du checkout ou mode démo).
 * Idempotent : seul le premier appel fait passer la commande en « paid » et lance l'étiquette.
 */
export async function markOrderPaid(orderId: string, pi?: Stripe.PaymentIntent) {
  const admin = createAdminClient();
  if (pi) {
    if (pi.metadata?.order_id !== orderId) throw new Error(`PaymentIntent ${pi.id} ≠ commande ${orderId}`);
    const order = await loadOrder(admin, orderId);
    if (pi.amount_received !== order.total_cents) {
      // Ne devrait jamais arriver (montant figé au checkout) : on encaisse mais on signale.
      console.error(`[orders] montant reçu ${pi.amount_received} ≠ total ${order.total_cents} (${orderId})`);
    }
  }
  const chargeId = typeof pi?.latest_charge === "string" ? pi.latest_charge : (pi?.latest_charge?.id ?? null);

  const { data: paid, error } = await admin
    .from("orders")
    .update({
      status: "paid",
      ...(pi ? { stripe_payment_intent_id: pi.id, stripe_charge_id: chargeId } : {}),
    })
    .eq("id", orderId)
    .in("status", ["cart", "pending_payment"])
    .select("*")
    .maybeSingle();
  if (error) throw error;
  if (!paid) return loadOrder(admin, orderId); // déjà traité

  notifyLater([paid.seller_id], {
    title: "💸 Nouvelle vente à expédier",
    body: `Commande ${paid.reference} · ${paid.item_count} article(s) · ${formatEUR(paid.items_total_cents)}`,
    url: `/vendeur/commandes/${paid.id}`,
    tag: `order-${paid.id}`,
  });

  try {
    return await generateLabel(paid.id);
  } catch (err) {
    // Le paiement reste acquis : le vendeur pourra relancer la génération depuis son tableau de bord.
    console.error("[orders] étiquette non générée", err);
    return paid;
  }
}

/** Génère l'étiquette d'envoi via le transporteur configuré (mock / Mondial Relay / Boxtal). */
export async function generateLabel(orderId: string) {
  const admin = createAdminClient();
  const order = await loadOrder(admin, orderId);
  if (order.status !== "paid") return order;
  if (!order.relay_point) throw new AppError("Point relais manquant", 409);

  const [{ data: items }, { data: people }] = await Promise.all([
    admin.from("order_items").select("package_size").eq("order_id", order.id),
    admin.from("profiles").select("id, username, display_name").in("id", [order.buyer_id, order.seller_id]),
  ]);
  const quote = shippingQuote((items ?? []).map((i) => i.package_size));
  const person = (id: string) => people?.find((p) => p.id === id);

  const label = await getShippingProvider().createLabel({
    orderReference: order.reference,
    packageSize: quote.packageSize,
    weightGrams: PACKAGE_WEIGHT_GRAMS[quote.packageSize],
    relayPoint: order.relay_point as unknown as RelayPoint,
    sender: { name: person(order.seller_id)?.display_name || person(order.seller_id)?.username || "Vendeur" },
    recipient: { name: person(order.buyer_id)?.display_name || person(order.buyer_id)?.username || "Acheteur" },
  });

  const { data, error } = await admin
    .from("orders")
    .update({
      status: "label_generated",
      carrier: label.carrier,
      tracking_number: label.trackingNumber,
      tracking_url: label.trackingUrl,
      label_url: label.labelUrl,
    })
    .eq("id", order.id)
    .eq("status", "paid")
    .select("*")
    .maybeSingle();
  if (error) throw error;
  return data ?? loadOrder(admin, orderId);
}

/** Vendeur : colis déposé au point relais. */
export async function markShipped(orderId: string, sellerId: string) {
  const admin = createAdminClient();
  const { data, error } = await admin
    .from("orders")
    .update({ status: "shipped" })
    .eq("id", orderId)
    .eq("seller_id", sellerId)
    .in("status", ["paid", "label_generated"])
    .select("*")
    .maybeSingle();
  if (error) throw error;
  if (!data) throw new AppError("Cette commande ne peut pas être marquée comme expédiée", 409);
  notifyLater([data.buyer_id], {
    title: "📦 Ton colis est en route",
    body: `Commande ${data.reference}. Confirme la réception dès que tu l'as récupéré.`,
    url: `/commandes/${data.id}`,
  });
  return data;
}

/** Événement transporteur : colis disponible au point relais (déblocage auto 48 h plus tard). */
export async function markDelivered(orderId: string) {
  const admin = createAdminClient();
  const { data } = await admin
    .from("orders")
    .update({ status: "delivered" })
    .eq("id", orderId)
    .eq("status", "shipped")
    .select("*")
    .maybeSingle();
  if (data) {
    notifyLater([data.buyer_id], {
      title: "📬 Colis disponible au point relais",
      body: "Vérifie tes articles puis valide la réception (sans action, validation automatique sous 48 h).",
      url: `/commandes/${data.id}`,
    });
  }
  return data;
}

/**
 * Libère le séquestre : « Reçu et validé » puis Transfer Stripe vers le vendeur
 * (montant des articles − 8 % ; le port reste à la plateforme qui a payé l'étiquette).
 * `source_transaction` lie le virement au paiement : il part même si les fonds ne sont pas
 * encore disponibles sur le solde de la plateforme.
 */
export async function releaseFunds(orderId: string, opts: { buyerId?: string } = {}) {
  const admin = createAdminClient();

  let query = admin.from("orders").update({ status: "received" }).eq("id", orderId).in("status", ["shipped", "delivered"]);
  if (opts.buyerId) query = query.eq("buyer_id", opts.buyerId);
  const { error: recErr } = await query;
  if (recErr) throw recErr;

  const order = await loadOrder(admin, orderId);
  if (opts.buyerId && order.buyer_id !== opts.buyerId) throw new AppError("Commande introuvable", 404);
  if (order.status === "funds_released") return order;
  if (order.status !== "received") {
    throw new AppError("La réception ne peut être confirmée qu'une fois le colis expédié", 409);
  }

  let transferId: string | null = null;
  if (serverFlags.stripeEnabled && order.stripe_charge_id) {
    const { data: seller } = await admin
      .from("profiles_private")
      .select("stripe_account_id")
      .eq("id", order.seller_id)
      .single();
    if (!seller?.stripe_account_id) {
      // Reste « received » : le cron release-funds réessaiera quand le vendeur aura un compte actif.
      throw new AppError("Le compte de paiement du vendeur n'est pas encore actif", 409, "SELLER_NOT_ONBOARDED");
    }
    if (order.seller_payout_cents > 0) {
      const transfer = await getStripeServer().transfers.create(
        {
          amount: order.seller_payout_cents,
          currency: order.currency,
          destination: seller.stripe_account_id,
          source_transaction: order.stripe_charge_id,
          transfer_group: order.id,
          description: `${APP_NAME} — ${order.reference}`,
          metadata: { order_id: order.id, reference: order.reference },
        },
        { idempotencyKey: `transfer_${order.id}` },
      );
      transferId = transfer.id;
    }
  } else if (serverFlags.stripeEnabled) {
    throw new AppError("Paiement introuvable pour cette commande", 409, "NO_CHARGE");
  }
  // Sinon : mode démo, aucun mouvement d'argent réel.

  const { data, error } = await admin
    .from("orders")
    .update({ status: "funds_released", stripe_transfer_id: transferId })
    .eq("id", order.id)
    .eq("status", "received")
    .select("*")
    .maybeSingle();
  if (error) throw error;
  const released = data ?? (await loadOrder(admin, orderId));
  notifyLater([released.seller_id], {
    title: "✅ Fonds débloqués",
    body: `${formatEUR(released.seller_payout_cents)} pour la commande ${released.reference}.`,
    url: "/vendeur",
  });
  return released;
}

/** Acheteur : « J'ai un problème » → litige, le déblocage automatique est gelé. */
export async function openDispute(orderId: string, buyerId: string, reason: string) {
  const admin = createAdminClient();
  const { data, error } = await admin
    .from("orders")
    .update({ status: "disputed", cancel_reason: `Litige : ${reason}`.slice(0, 500) })
    .eq("id", orderId)
    .eq("buyer_id", buyerId)
    .in("status", ["paid", "label_generated", "shipped", "delivered"])
    .select("*")
    .maybeSingle();
  if (error) throw error;
  if (!data) throw new AppError("Impossible d'ouvrir un litige sur cette commande", 409);
  notifyLater([data.seller_id], {
    title: "⚠️ Litige ouvert",
    body: `L'acheteur signale un problème sur ${data.reference}. Les fonds sont gelés.`,
    url: `/vendeur/commandes/${data.id}`,
  });
  return data;
}

/** Annule une commande impayée et remet ses articles en « invendu ». */
export async function cancelUnpaidOrder(orderId: string, reason: string) {
  const admin = createAdminClient();
  const { data, error } = await admin
    .from("orders")
    .update({ status: "cancelled", cancel_reason: reason })
    .eq("id", orderId)
    .in("status", ["cart", "pending_payment"])
    .select("*")
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;

  if (data.stripe_payment_intent_id && serverFlags.stripeEnabled) {
    await getStripeServer()
      .paymentIntents.cancel(data.stripe_payment_intent_id)
      .catch((e) => console.warn("[orders] annulation PI", e?.message));
  }
  const { data: items } = await admin.from("order_items").select("product_id").eq("order_id", data.id);
  const ids = (items ?? []).map((i) => i.product_id);
  if (ids.length) {
    await admin.from("products").update({ status: "unsold", buyer_id: null }).in("id", ids);
  }
  notifyLater([data.buyer_id], {
    title: "Commande annulée",
    body: `${data.reference} : ${reason}`,
    url: `/commandes/${data.id}`,
  });
  return data;
}

/**
 * Délai de 24 h dépassé : prélèvement automatique sur la carte enregistrée (hors session)
 * avec le dernier point relais connu ; à défaut, annulation.
 */
export async function settleExpiredCart(order: Order): Promise<"paid" | "pending" | "cancelled"> {
  const admin = createAdminClient();
  const { data: pp } = await admin
    .from("profiles_private")
    .select("stripe_customer_id, default_payment_method_id, has_payment_method, default_relay_point")
    .eq("id", order.buyer_id)
    .single();

  const relay = (order.relay_point ?? pp?.default_relay_point) as unknown as RelayPoint | null;
  if (!relay || !pp?.has_payment_method) {
    await cancelUnpaidOrder(order.id, "Paiement non effectué sous 24 h");
    return "cancelled";
  }
  const prepared = await prepareCheckout(admin, order, relay);

  if (!serverFlags.stripeEnabled) {
    if (!serverFlags.demoPaymentsAllowed) {
      await cancelUnpaidOrder(order.id, "Paiement non effectué sous 24 h");
      return "cancelled";
    }
    await markOrderPaid(order.id);
    return "paid";
  }
  if (!pp.stripe_customer_id || !pp.default_payment_method_id) {
    await cancelUnpaidOrder(order.id, "Aucune carte valide pour le prélèvement");
    return "cancelled";
  }

  try {
    const pi = await getStripeServer().paymentIntents.create(
      {
        amount: prepared.total_cents,
        currency: prepared.currency,
        customer: pp.stripe_customer_id,
        payment_method: pp.default_payment_method_id,
        allowed_payment_method_types: ["card"],
        off_session: true,
        confirm: true,
        transfer_group: prepared.id,
        description: `${APP_NAME} — commande ${prepared.reference} (prélèvement automatique)`,
        metadata: orderMetadata(prepared),
      },
      { idempotencyKey: `auto_charge_${prepared.id}` },
    );
    if (pi.status === "succeeded") {
      await markOrderPaid(prepared.id, pi);
      return "paid";
    }
    await admin
      .from("orders")
      .update({ stripe_payment_intent_id: pi.id, status: "pending_payment" })
      .eq("id", prepared.id)
      .eq("status", "cart");
    return "pending";
  } catch (err) {
    // Carte refusée ou authentification requise hors session → annulation
    console.warn("[orders] prélèvement auto refusé", (err as Error).message);
    await cancelUnpaidOrder(order.id, "Le prélèvement automatique a été refusé");
    return "cancelled";
  }
}

export function orderMetadata(order: Order) {
  return {
    order_id: order.id,
    reference: order.reference,
    buyer_id: order.buyer_id,
    seller_id: order.seller_id,
    live_id: order.live_id,
  };
}

export const orderUrl = (orderId: string) => `${publicEnv.appUrl}/commandes/${orderId}`;
