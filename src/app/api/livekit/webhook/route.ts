import { createAdminClient } from "@/lib/supabase/admin";
import { liveIdFromRoom, livekitWebhookReceiver } from "@/lib/livekit/server";
import { serverFlags } from "@/lib/env";

/**
 * Webhook LiveKit (Settings → Webhooks → https://<app>/api/livekit/webhook)
 * - participant_joined / participant_left : nombre de spectateurs affiché dans le fil
 * - room_finished : fin du live si le vendeur a quitté sans terminer (crash, réseau)
 */
export async function POST(request: Request) {
  if (!serverFlags.livekitEnabled) return new Response("LiveKit non configuré", { status: 404 });

  const body = await request.text();
  let event;
  try {
    event = await livekitWebhookReceiver().receive(body, request.headers.get("Authorization") ?? undefined);
  } catch {
    return new Response("Signature invalide", { status: 401 });
  }

  const liveId = liveIdFromRoom(event.room?.name);
  if (!liveId) return new Response("ok");
  const admin = createAdminClient();

  if (event.event === "participant_joined" || event.event === "participant_left") {
    const viewers = Math.max(0, (event.room?.numParticipants ?? 1) - 1); // sans le vendeur
    const { data: live } = await admin.from("lives").select("peak_viewers").eq("id", liveId).single();
    await admin
      .from("lives")
      .update({ viewer_count: viewers, peak_viewers: Math.max(viewers, live?.peak_viewers ?? 0) })
      .eq("id", liveId)
      .eq("status", "live");
  }

  if (event.event === "room_finished") {
    await admin.rpc("service_end_live", { p_live_id: liveId });
  }

  return new Response("ok");
}
