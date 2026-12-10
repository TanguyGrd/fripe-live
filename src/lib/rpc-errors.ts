import { formatEUR } from "@/lib/format";

type PgError = { message?: string; details?: string | null; code?: string } | null | undefined;

/** Traduit les codes d'erreur levés par les fonctions SQL en messages FR lisibles. */
export function rpcErrorMessage(error: PgError): string {
  const msg = error?.message ?? "";
  if (error?.code === "23505" && msg.includes("lives_one_running_per_seller")) return "Tu as déjà un live en cours.";
  if (msg.includes("BID_TOO_LOW")) {
    const min = Number(error?.details);
    return Number.isFinite(min) && min > 0
      ? `Quelqu'un a été plus rapide ! Enchère minimum : ${formatEUR(min)}`
      : "Quelqu'un a été plus rapide !";
  }
  const map: Record<string, string> = {
    AUTH_REQUIRED: "Connecte-toi pour participer",
    PAYMENT_METHOD_REQUIRED: "Ajoute une carte pour enchérir — aucun débit maintenant",
    ALREADY_HIGHEST_BIDDER: "Tu mènes déjà l'enchère 🎉",
    AUCTION_ENDED: "Trop tard, l'enchère est terminée",
    AUCTION_NOT_RUNNING: "L'enchère n'a pas encore commencé",
    PRODUCT_NOT_AVAILABLE: "Trop tard, l'article vient d'être vendu",
    PRODUCT_NOT_FOUND: "Article introuvable",
    PRODUCT_NOT_PINNED: "Épingle l'article avant de lancer le chrono",
    AUCTION_IN_PROGRESS: "Attends la fin du chrono",
    SELLER_CANNOT_BID: "Tu ne peux pas enchérir sur tes propres articles",
    SELLER_CANNOT_BUY: "Tu ne peux pas acheter tes propres articles",
    RATE_LIMITED: "Doucement 🙂 un message par seconde",
    BANNED_BY_SELLER: "Tu ne peux plus participer à ce live",
    LIVE_NOT_RUNNING: "Le live n'est pas en cours",
    NOT_AN_AUCTION: "Cet article est à prix fixe",
    FORBIDDEN: "Action non autorisée",
    FORBIDDEN_OR_INVALID_STATE: "Action impossible pour le moment",
  };
  const code = Object.keys(map).find((k) => msg.includes(k));
  if (code) return map[code];
  if (msg.includes("row-level security")) return "Action non autorisée";
  return "Oups, une erreur est survenue. Réessaie.";
}

export const isPaymentMethodError = (error: PgError) => Boolean(error?.message?.includes("PAYMENT_METHOD_REQUIRED"));
export const isAuthError = (error: PgError) => Boolean(error?.message?.includes("AUTH_REQUIRED"));
