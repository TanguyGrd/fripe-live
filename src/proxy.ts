import type { NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/proxy";

export async function proxy(request: NextRequest) {
  return updateSession(request);
}

export const config = {
  matcher: [
    // Tout sauf les ressources statiques, les webhooks et le service worker
    "/((?!_next/static|_next/image|favicon.ico|sw.js|hors-ligne.html|icons/|demo/|api/stripe/webhook|api/livekit/webhook|api/shipping/webhook|api/cron|.*\\.(?:svg|png|jpg|jpeg|gif|webp|mp4)$).*)",
  ],
};
