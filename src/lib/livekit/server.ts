import "server-only";
import { AccessToken, WebhookReceiver } from "livekit-server-sdk";
import { requireServerEnv } from "@/lib/env";

/** Une room LiveKit par live. */
export const roomNameFor = (liveId: string) => `live_${liveId}`;
export const liveIdFromRoom = (room: string | undefined) =>
  room?.startsWith("live_") ? room.slice("live_".length) : null;

export async function createLiveKitToken(opts: {
  liveId: string;
  identity: string;
  name: string;
  canPublish: boolean;
}) {
  const at = new AccessToken(requireServerEnv("LIVEKIT_API_KEY"), requireServerEnv("LIVEKIT_API_SECRET"), {
    identity: opts.identity,
    name: opts.name,
    ttl: "6h",
    metadata: JSON.stringify({ role: opts.canPublish ? "seller" : "viewer" }),
  });
  at.addGrant({
    room: roomNameFor(opts.liveId),
    roomJoin: true,
    canPublish: opts.canPublish, // seul le vendeur diffuse
    canSubscribe: true,
    canPublishData: false,
  });
  return at.toJwt();
}

export function livekitWebhookReceiver() {
  return new WebhookReceiver(requireServerEnv("LIVEKIT_API_KEY"), requireServerEnv("LIVEKIT_API_SECRET"));
}
