import { COMMISSION_BPS } from "@/lib/env";

/**
 * Commission plateforme : 8 % du montant des ARTICLES (le port est exclu).
 * Arrondi identique à la colonne générée orders.platform_fee_cents.
 */
export function computeFees(itemsTotalCents: number, commissionBps = COMMISSION_BPS) {
  const platformFee = Math.floor((itemsTotalCents * commissionBps + 5000) / 10000);
  return { platformFee, sellerPayout: itemsTotalCents - platformFee };
}
