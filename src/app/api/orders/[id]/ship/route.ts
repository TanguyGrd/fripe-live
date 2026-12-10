import { getUser } from "@/lib/supabase/server";
import { markShipped } from "@/lib/orders/service";
import { errorResponse, jsonError } from "@/lib/http";

/** Vendeur : colis déposé au point relais → « Expédié » (déblocage automatique J+10 sans nouvelle). */
export async function POST(_request: Request, ctx: RouteContext<"/api/orders/[id]/ship">) {
  const { id } = await ctx.params;
  const { user } = await getUser();
  if (!user) return jsonError("Connecte-toi", 401);
  try {
    return Response.json({ order: await markShipped(id, user.id) });
  } catch (err) {
    return errorResponse(err);
  }
}
