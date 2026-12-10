import { getUser } from "@/lib/supabase/server";
import { releaseFunds } from "@/lib/orders/service";
import { errorResponse, jsonError } from "@/lib/http";

/**
 * Acheteur : « Tout est OK » → commande « Reçu et validé » puis Transfer Stripe au vendeur
 * (articles − 8 %, source_transaction = paiement de la commande) → « Fonds débloqués ».
 */
export async function POST(_request: Request, ctx: RouteContext<"/api/orders/[id]/confirm">) {
  const { id } = await ctx.params;
  const { user } = await getUser();
  if (!user) return jsonError("Connecte-toi", 401);
  try {
    const order = await releaseFunds(id, { buyerId: user.id });
    return Response.json({ order });
  } catch (err) {
    return errorResponse(err);
  }
}
