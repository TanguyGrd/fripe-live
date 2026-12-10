import { getUser } from "@/lib/supabase/server";
import { getShippingProvider } from "@/lib/shipping";
import { errorResponse, jsonError } from "@/lib/http";

/** Recherche de points relais par code postal : GET /api/shipping/relay-points?cp=75011 */
export async function GET(request: Request) {
  const { user } = await getUser();
  if (!user) return jsonError("Connecte-toi", 401);
  const cp = new URL(request.url).searchParams.get("cp")?.trim() ?? "";
  if (!/^\d{5}$/.test(cp)) return jsonError("Code postal invalide (5 chiffres)");
  try {
    const points = await getShippingProvider().searchRelayPoints({ postalCode: cp, country: "FR", limit: 8 });
    return Response.json({ points });
  } catch (err) {
    return errorResponse(err);
  }
}
