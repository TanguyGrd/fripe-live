import type { Order, OrderItem, PublicProfile } from "@/types/app";

/** Commande + articles + parties + live (lecture via la RLS : acheteur ou vendeur uniquement). */
export const ORDER_DETAIL_SELECT =
  "*, items:order_items(*), buyer:profiles!orders_buyer_id_fkey(id, username, display_name, avatar_url), seller:profiles!orders_seller_id_fkey(id, username, display_name, avatar_url), live:lives(id, title)";

export type OrderDetailData = Order & {
  items: OrderItem[];
  buyer: PublicProfile | null;
  seller: PublicProfile | null;
  live: { id: string; title: string } | null;
};

/** Liste : commande + aperçu des articles. */
export const ORDER_LIST_SELECT =
  "*, items:order_items(id, title, photo_url), buyer:profiles!orders_buyer_id_fkey(id, username, display_name, avatar_url), seller:profiles!orders_seller_id_fkey(id, username, display_name, avatar_url), live:lives(id, title)";

export type OrderListData = Order & {
  items: Pick<OrderItem, "id" | "title" | "photo_url">[];
  buyer: PublicProfile | null;
  seller: PublicProfile | null;
  live: { id: string; title: string } | null;
};
