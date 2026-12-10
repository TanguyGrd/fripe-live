import "server-only";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";
import { publicEnv } from "@/lib/env";

/**
 * Client « service_role » : contourne la RLS. À utiliser UNIQUEMENT dans les Route Handlers
 * (webhooks Stripe/LiveKit, cron, paiements), jamais dans un composant client.
 */
export function createAdminClient() {
  const key = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key) throw new Error("Variable d'environnement manquante : SUPABASE_SECRET_KEY");
  return createClient<Database>(publicEnv.supabaseUrl, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
