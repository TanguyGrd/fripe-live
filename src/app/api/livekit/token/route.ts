import { z } from "zod";
import { getUser } from "@/lib/supabase/server";
import { createLiveKitToken } from "@/lib/livekit/server";
import { publicEnv, serverFlags } from "@/lib/env";

const Body = z.object({ liveId: z.uuid() });

/**
 * Jeton LiveKit : vendeur = publication caméra/micro, spectateur = lecture seule.
 * Sans clés LiveKit → { mode: "demo" } (webcam locale / vidéo de démonstration).
 */
export async function POST(request: Request) {
  const parsed = Body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Requête invalide" }, { status: 400 });
  if (!serverFlags.livekitEnabled) return Response.json({ mode: "demo" });

  const { supabase, user } = await getUser();
  const { data: live } = await supabase
    .from("lives")
    .select("id, seller_id, status")
    .eq("id", parsed.data.liveId)
    .maybeSingle();
  if (!live) return Response.json({ error: "Live introuvable" }, { status: 404 });

  const isSeller = user?.id === live.seller_id;
  if (!isSeller && live.status !== "live") {
    return Response.json({ error: "Le live n'a pas encore commencé" }, { status: 409 });
  }

  let name = "Spectateur";
  if (user) {
    const { data: profile } = await supabase.from("profiles").select("username").eq("id", user.id).single();
    name = profile?.username ?? name;
  }

  const token = await createLiveKitToken({
    liveId: live.id,
    identity: user ? user.id : `anon-${crypto.randomUUID()}`,
    name,
    canPublish: isSeller,
  });
  return Response.json({ mode: "livekit", url: publicEnv.livekitUrl, token });
}
