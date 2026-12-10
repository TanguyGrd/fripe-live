import { createAdminClient } from "@/lib/supabase/admin";
import { isCronAuthorized, unauthorized } from "@/lib/cron";
import { sendPushToUsers } from "@/lib/push/web-push";

/** « Me rappeler » (chaque minute) : notifie les inscrits dès que le live passe EN DIRECT. */
async function handler(request: Request) {
  if (!isCronAuthorized(request)) return unauthorized();
  const admin = createAdminClient();
  const { data: rows, error } = await admin
    .from("live_reminders")
    .select("user_id, live_id, lives!inner(title, status, seller:profiles!lives_seller_id_fkey(username))")
    .is("notified_at", null)
    .eq("lives.status", "live")
    .limit(1000);
  if (error) return Response.json({ error: error.message }, { status: 500 });

  const byLive = new Map<string, { title: string; seller: string; users: string[] }>();
  for (const r of rows ?? []) {
    const entry = byLive.get(r.live_id) ?? { title: r.lives.title, seller: r.lives.seller?.username ?? "", users: [] };
    entry.users.push(r.user_id);
    byLive.set(r.live_id, entry);
  }

  let sent = 0;
  for (const [liveId, live] of byLive) {
    // Marqué AVANT l'envoi : jamais de double notification si l'envoi est lent.
    await admin
      .from("live_reminders")
      .update({ notified_at: new Date().toISOString() })
      .eq("live_id", liveId)
      .in("user_id", live.users);
    sent += await sendPushToUsers(live.users, {
      title: `🔴 @${live.seller} est en direct`,
      body: live.title,
      url: `/live/${liveId}`,
      tag: `live-${liveId}`,
    });
  }
  return Response.json({ lives: byLive.size, sent });
}

export { handler as GET, handler as POST };
