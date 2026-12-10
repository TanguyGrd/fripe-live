import type { Enums } from "@/types/database.types";

export type OrderStatus = Enums<"order_status">;

/** Étapes affichées dans le suivi (ordre chronologique). */
export const ORDER_STEPS: { status: OrderStatus; label: string; hint: string }[] = [
  { status: "paid", label: "Payé", hint: "Ton paiement est sécurisé, les fonds sont bloqués." },
  { status: "label_generated", label: "Étiquette générée", hint: "Le vendeur prépare ton colis." },
  { status: "shipped", label: "Expédié", hint: "Ton colis est en route vers le point relais." },
  { status: "received", label: "Reçu et validé", hint: "Tu as confirmé que tout est conforme." },
  { status: "funds_released", label: "Fonds débloqués", hint: "Le vendeur a été payé. Merci !" },
];

const RANK: Record<OrderStatus, number> = {
  cart: -2, pending_payment: -1, paid: 0, label_generated: 1, shipped: 2, delivered: 2,
  received: 3, funds_released: 4, cancelled: -3, refunded: -3, disputed: 2,
};

export const stepIndex = (s: OrderStatus) => RANK[s];

export const STATUS_LABEL: Record<OrderStatus, string> = {
  cart: "Panier en cours",
  pending_payment: "Paiement en attente",
  paid: "Payé",
  label_generated: "Étiquette générée",
  shipped: "Expédié",
  delivered: "Livré au point relais",
  received: "Reçu et validé",
  funds_released: "Terminé",
  cancelled: "Annulée",
  refunded: "Remboursée",
  disputed: "Litige en cours",
};
