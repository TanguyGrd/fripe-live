import { z } from "zod";
import { getUser } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { jsonError, readJson } from "@/lib/http";

const Subscription = z.object({
  endpoint: z.url().max(1000),
  keys: z.object({ p256dh: z.string().min(1).max(200), auth: z.string().min(1).max(100) }),
});

/** Enregistre l'abonnement Web Push de cet appareil (un appareil = un utilisateur). */
export async function POST(request: Request) {
  const { user } = await getUser();
  if (!user) return jsonError("Connecte-toi", 401);
  const parsed = Subscription.safeParse(await readJson(request));
  if (!parsed.success) return jsonError("Abonnement invalide");
  const admin = createAdminClient();
  await admin.from("push_subscriptions").delete().eq("endpoint", parsed.data.endpoint);
  const { error } = await admin.from("push_subscriptions").insert({
    user_id: user.id,
    endpoint: parsed.data.endpoint,
    p256dh: parsed.data.keys.p256dh,
    auth: parsed.data.keys.auth,
  });
  if (error) return jsonError("Impossible d'activer les notifications", 500);
  return Response.json({ ok: true });
}

/** Désabonnement de cet appareil. */
export async function DELETE(request: Request) {
  const { supabase, user } = await getUser();
  if (!user) return jsonError("Connecte-toi", 401);
  const parsed = z.object({ endpoint: z.url() }).safeParse(await readJson(request));
  if (!parsed.success) return jsonError("Requête invalide");
  await supabase.from("push_subscriptions").delete().eq("endpoint", parsed.data.endpoint);
  return Response.json({ ok: true });
}
