import type Stripe from "stripe";
import { createAdminClient } from "@/lib/supabase/admin";
import { getStripeServer } from "@/lib/stripe/server";
import { syncConnectAccount } from "@/lib/stripe/connect";
import { saveDefaultPaymentMethod } from "@/lib/stripe/customers";
import { markOrderPaid } from "@/lib/orders/service";
import type { Json } from "@/types/database";

/**
 * Webhook Stripe — idempotent :
 *  1. vérification de la signature (corps brut) ;
 *  2. journalisation dans stripe_events (clé primaire = evt_…) ;
 *  3. un événement déjà traité (processed_at non nul) est ignoré ;
 *  4. les traitements eux-mêmes sont idempotents (mises à jour conditionnelles sur le statut).
 * Toute erreur renvoie 500 → Stripe réessaie (jusqu'à 3 jours).
 *
 * Deux secrets possibles : endpoint « compte plateforme » (STRIPE_WEBHOOK_SECRET) et endpoint
 * « comptes connectés » (STRIPE_CONNECT_WEBHOOK_SECRET, pour account.updated).
 * Avec `stripe listen`, un seul secret couvre les deux.
 */
export async function POST(request: Request) {
  const signature = request.headers.get("stripe-signature");
  const secrets = [process.env.STRIPE_WEBHOOK_SECRET, process.env.STRIPE_CONNECT_WEBHOOK_SECRET].filter(
    (s): s is string => Boolean(s),
  );
  if (!signature || secrets.length === 0) return new Response("Webhook non configuré", { status: 400 });

  const body = await request.text();
  let event: Stripe.Event | null = null;
  for (const secret of secrets) {
    try {
      event = getStripeServer().webhooks.constructEvent(body, signature, secret);
      break;
    } catch {
      /* secret suivant */
    }
  }
  if (!event) return new Response("Signature invalide", { status: 400 });

  const admin = createAdminClient();
  const { data: existing } = await admin.from("stripe_events").select("processed_at").eq("id", event.id).maybeSingle();
  if (existing?.processed_at) return Response.json({ received: true, duplicate: true });
  if (!existing) {
    const { error } = await admin
      .from("stripe_events")
      .insert({ id: event.id, type: event.type, payload: JSON.parse(body) as { [key: string]: Json } });
    if (error && error.code !== "23505") return new Response("Erreur base de données", { status: 500 });
  }

  try {
    await handleEvent(event);
    await admin.from("stripe_events").update({ processed_at: new Date().toISOString() }).eq("id", event.id);
    return Response.json({ received: true });
  } catch (err) {
    console.error(`[stripe] ${event.type} ${event.id}`, err);
    return new Response("Erreur de traitement", { status: 500 });
  }
}

async function handleEvent(event: Stripe.Event) {
  const admin = createAdminClient();

  switch (event.type) {
    case "payment_intent.succeeded": {
      const pi = event.data.object;
      if (pi.metadata?.order_id) await markOrderPaid(pi.metadata.order_id, pi);
      break;
    }

    case "payment_intent.payment_failed": {
      // Retour au panier : l'acheteur peut réessayer (ou changer de carte) jusqu'à l'échéance.
      const pi = event.data.object;
      if (pi.metadata?.order_id) {
        await admin
          .from("orders")
          .update({ status: "cart" })
          .eq("id", pi.metadata.order_id)
          .eq("status", "pending_payment");
      }
      break;
    }

    case "setup_intent.succeeded": {
      await saveDefaultPaymentMethod(event.data.object);
      break;
    }

    case "account.updated": {
      await syncConnectAccount(event.data.object);
      break;
    }

    case "charge.dispute.created": {
      // Rétrofacturation bancaire : on gèle la commande. Si les fonds étaient déjà versés,
      // il faut annuler le Transfer manuellement (stripe.transfers.createReversal).
      const dispute = event.data.object;
      const chargeId = typeof dispute.charge === "string" ? dispute.charge : dispute.charge.id;
      const { data } = await admin
        .from("orders")
        .update({ status: "disputed", cancel_reason: `Litige bancaire : ${dispute.reason}` })
        .eq("stripe_charge_id", chargeId)
        .in("status", ["paid", "label_generated", "shipped", "delivered"])
        .select("id");
      if (!data?.length) console.warn(`[stripe] litige ${dispute.id} sur une commande déjà soldée : action manuelle`);
      break;
    }

    case "charge.refunded": {
      const charge = event.data.object;
      if (charge.refunded) {
        await admin
          .from("orders")
          .update({ status: "refunded" })
          .eq("stripe_charge_id", charge.id)
          .in("status", ["paid", "label_generated", "disputed"]);
      }
      break;
    }

    default:
      // Événement non utilisé : journalisé seulement.
      break;
  }
}
