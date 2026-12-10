import { createAdminClient } from "@/lib/supabase/admin";
import { isCronAuthorized, unauthorized } from "@/lib/cron";
import { releaseFunds } from "@/lib/orders/service";

/**
 * Déblocage automatique (toutes les heures) : 48 h après « Livré » ou 10 j après « Expédié »
 * sans litige. Réessaie aussi les commandes « received » dont le Transfer a échoué.
 */
async function handler(request: Request) {
  if (!isCronAuthorized(request)) return unauthorized();
  const admin = createAdminClient();
  const now = new Date().toISOString();
  const [{ data: due }, { data: stuck }] = await Promise.all([
    admin.from("orders").select("id").in("status", ["shipped", "delivered"]).lte("auto_release_at", now).limit(100),
    admin.from("orders").select("id").eq("status", "received").limit(100),
  ]);

  const results = { released: 0, failed: 0 };
  for (const { id } of [...(due ?? []), ...(stuck ?? [])]) {
    try {
      await releaseFunds(id);
      results.released++;
    } catch (err) {
      results.failed++;
      console.warn(`[cron] release-funds ${id}`, (err as Error).message);
    }
  }
  return Response.json(results);
}

export { handler as GET, handler as POST };
