import { z } from "zod";
import { getUser } from "@/lib/supabase/server";
import { openDispute } from "@/lib/orders/service";
import { errorResponse, jsonError, readJson } from "@/lib/http";

const Body = z.object({ reason: z.string().trim().min(5, "Décris le problème en quelques mots").max(400) });

/** Acheteur : « J'ai un problème » → litige, fonds gelés jusqu'à arbitrage par l'équipe. */
export async function POST(request: Request, ctx: RouteContext<"/api/orders/[id]/dispute">) {
  const { id } = await ctx.params;
  const { user } = await getUser();
  if (!user) return jsonError("Connecte-toi", 401);
  const parsed = Body.safeParse(await readJson(request));
  if (!parsed.success) return jsonError(parsed.error.issues[0]?.message ?? "Requête invalide");
  try {
    return Response.json({ order: await openDispute(id, user.id, parsed.data.reason) });
  } catch (err) {
    return errorResponse(err);
  }
}
