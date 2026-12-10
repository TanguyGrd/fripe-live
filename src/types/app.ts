import type { Tables } from "@/types/database.types";
import type { Database } from "@/types/database";

export type Live = Tables<"lives">;
export type Product = Tables<"products">;
export type Bid = Tables<"bids">;
export type ChatMessage = Tables<"chat_messages">;
export type Order = Database["public"]["Tables"]["orders"]["Row"];
export type OrderItem = Tables<"order_items">;
export type Profile = Tables<"profiles">;
export type PublicProfile = Pick<Profile, "id" | "username" | "display_name" | "avatar_url">;

/** Charge utile émise par realtime.broadcast_changes() (triggers SQL). */
export type DbChange<T = Record<string, unknown>> = {
  schema: string;
  table: string;
  operation: "INSERT" | "UPDATE" | "DELETE";
  record: T | null;
  old_record: T | null;
};

export type Viewer = {
  id: string;
  username: string;
  hasPaymentMethod: boolean;
};

/** Relais choisi au checkout (structure commune Mondial Relay / Boxtal / mock). */
export type RelayPoint = {
  provider: string;
  id: string;
  name: string;
  address: string;
  postal_code: string;
  city: string;
  country: string;
  lat?: number;
  lng?: number;
  opening_hours?: string;
  distance_m?: number;
};
