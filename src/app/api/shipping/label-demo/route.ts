import { getUser } from "@/lib/supabase/server";
import { escapeHtml } from "@/lib/utils";
import type { RelayPoint } from "@/types/app";

/** Étiquette fictive (fournisseur « mock ») : page imprimable, réservée au vendeur de la commande. */
export async function GET(request: Request) {
  const ref = new URL(request.url).searchParams.get("ref") ?? "";
  const { supabase, user } = await getUser();
  if (!user) return new Response("Non autorisé", { status: 401 });
  const { data: order } = await supabase
    .from("orders")
    .select("reference, seller_id, tracking_number, carrier, relay_point, item_count, buyer:profiles!orders_buyer_id_fkey(username, display_name)")
    .eq("reference", ref)
    .maybeSingle();
  if (!order || order.seller_id !== user.id) return new Response("Introuvable", { status: 404 });

  const relay = order.relay_point as unknown as RelayPoint | null;
  const buyer = order.buyer?.display_name || order.buyer?.username || "";
  const html = `<!doctype html><html lang="fr"><meta charset="utf-8"><title>Étiquette ${escapeHtml(order.reference)}</title>
<style>body{font-family:system-ui,sans-serif;display:grid;place-items:center;min-height:100vh;margin:0;background:#f4f4f5}
.l{width:100mm;border:2px dashed #111;padding:8mm;background:#fff}h1{font-size:18px;margin:0 0 4mm}
.b{font:700 28px monospace;letter-spacing:2px;margin:4mm 0;padding:3mm;border:2px solid #111;text-align:center}
small{color:#71717a}</style>
<div class="l"><small>${escapeHtml(order.carrier ?? "")} — ÉTIQUETTE DE DÉMONSTRATION (non valable)</small>
<h1>Point relais : ${escapeHtml(relay?.name ?? "")}</h1>
<div>${escapeHtml(relay?.address ?? "")}<br>${escapeHtml(relay?.postal_code ?? "")} ${escapeHtml(relay?.city ?? "")}</div>
<p>Destinataire : <b>${escapeHtml(buyer)}</b></p>
<div class="b">${escapeHtml(order.tracking_number ?? "")}</div>
<small>${escapeHtml(order.reference)} · ${order.item_count} article(s)</small></div>
<script>window.print()</script></html>`;
  return new Response(html, { headers: { "Content-Type": "text/html; charset=utf-8" } });
}
