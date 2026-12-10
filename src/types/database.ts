import type { Database as Generated } from "@/types/database.types";

/**
 * Surcouche des types générés : les colonnes GÉNÉRÉES de orders (commission 8 %, versement
 * vendeur, total) sont typées « number | null » par le générateur alors qu'elles ne peuvent
 * jamais être nulles (calculées à partir de colonnes NOT NULL).
 * À importer à la place de database.types.ts (régénérable sans perdre cette correction).
 */
type GeneratedCols = "platform_fee_cents" | "seller_payout_cents" | "total_cents";
type OrdersTable = Generated["public"]["Tables"]["orders"];

export type Database = Omit<Generated, "public"> & {
  public: Omit<Generated["public"], "Tables"> & {
    Tables: Omit<Generated["public"]["Tables"], "orders"> & {
      orders: Omit<OrdersTable, "Row"> & {
        Row: Omit<OrdersTable["Row"], GeneratedCols> & Record<GeneratedCols, number>;
      };
    };
  };
};

export type { Json, Enums, Tables, TablesInsert, TablesUpdate } from "@/types/database.types";
