import { getUser } from "@/lib/supabase/server";
import { generateLabel } from "@/lib/orders/service";
import { errorResponse, jsonError } from "@/lib/http";

/** Vendeur : (re)génère l'étiquette si la génération automatique a échoué après paiement. */
export async function POST(_request: Request, ctx: RouteContext<"/api/orders/[id]/label">) {
  const { id } = await ctx.params;
  const { supabase, user } = await getUser();
  if (!user) return jsonError("Connecte-toi", 401);
  const { data: order } = await supabase.from("orders").select("seller_id").eq("id", id).maybeSingle();
  if (!order || order.seller_id !== user.id) return jsonError("Commande introuvable", 404);
  try {
    return Response.json({ order: await generateLabel(id) });
  } catch (err) {
    return errorResponse(err);
  }
}
