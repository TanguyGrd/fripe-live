import { timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { markDelivered } from "@/lib/orders/service";

const Body = z.object({ tracking_number: z.string().min(4).max(60), event: z.enum(["delivered"]) });

/**
 * Événements transporteur normalisés (à brancher sur le webhook Boxtal ou un polling Mondial Relay) :
 * POST { tracking_number, event: "delivered" } avec « Authorization: Bearer <SHIPPING_WEBHOOK_SECRET> ».
 * « Livré au point relais » → déblocage automatique des fonds 48 h plus tard sans litige.
 */
export async function POST(request: Request) {
  const secret = process.env.SHIPPING_WEBHOOK_SECRET;
  const header = Buffer.from(request.headers.get("authorization") ?? "");
  const expected = Buffer.from(`Bearer ${secret}`);
  if (!secret || header.length !== expected.length || !timingSafeEqual(header, expected)) {
    return Response.json({ error: "Non autorisé" }, { status: 401 });
  }
  const parsed = Body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Requête invalide" }, { status: 400 });

  const { data: order } = await createAdminClient()
    .from("orders")
    .select("id")
    .eq("tracking_number", parsed.data.tracking_number)
    .maybeSingle();
  if (!order) return Response.json({ error: "Colis inconnu" }, { status: 404 });
  const updated = await markDelivered(order.id);
  return Response.json({ ok: true, status: updated?.status ?? "inchangé" });
}
