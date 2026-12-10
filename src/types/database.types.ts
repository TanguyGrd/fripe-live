export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type Database = {
  graphql_public: {
    Tables: {
      [_ in never]: never;
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      graphql: {
        Args: {
          extensions?: Json;
          operationName?: string;
          query?: string;
          variables?: Json;
        };
        Returns: Json;
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
  public: {
    Tables: {
      bids: {
        Row: {
          amount_cents: number;
          bidder_id: string;
          bidder_username: string;
          created_at: string;
          id: number;
          live_id: string;
          product_id: string;
        };
        ComputedFields: never;
        Insert: {
          amount_cents: number;
          bidder_id: string;
          bidder_username: string;
          created_at?: string;
          id?: never;
          live_id: string;
          product_id: string;
        };
        Update: {
          amount_cents?: number;
          bidder_id?: string;
          bidder_username?: string;
          created_at?: string;
          id?: never;
          live_id?: string;
          product_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "bids_bidder_id_fkey";
            columns: ["bidder_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "bids_live_id_fkey";
            columns: ["live_id"];
            isOneToOne: false;
            referencedRelation: "lives";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "bids_product_id_fkey";
            columns: ["product_id"];
            isOneToOne: false;
            referencedRelation: "products";
            referencedColumns: ["id"];
          },
        ];
      };
      chat_messages: {
        Row: {
          avatar_url: string | null;
          body: string;
          created_at: string;
          id: number;
          kind: Database["public"]["Enums"]["chat_kind"];
          live_id: string;
          user_id: string | null;
          username: string | null;
        };
        ComputedFields: never;
        Insert: {
          avatar_url?: string | null;
          body: string;
          created_at?: string;
          id?: never;
          kind?: Database["public"]["Enums"]["chat_kind"];
          live_id: string;
          user_id?: string | null;
          username?: string | null;
        };
        Update: {
          avatar_url?: string | null;
          body?: string;
          created_at?: string;
          id?: never;
          kind?: Database["public"]["Enums"]["chat_kind"];
          live_id?: string;
          user_id?: string | null;
          username?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "chat_messages_live_id_fkey";
            columns: ["live_id"];
            isOneToOne: false;
            referencedRelation: "lives";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "chat_messages_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      live_reminders: {
        Row: {
          created_at: string;
          live_id: string;
          notified_at: string | null;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          live_id: string;
          notified_at?: string | null;
          user_id?: string;
        };
        Update: {
          created_at?: string;
          live_id?: string;
          notified_at?: string | null;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "live_reminders_live_id_fkey";
            columns: ["live_id"];
            isOneToOne: false;
            referencedRelation: "lives";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "live_reminders_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      lives: {
        Row: {
          category: Database["public"]["Enums"]["live_category"];
          cover_url: string | null;
          created_at: string;
          description: string | null;
          dominant_size: string | null;
          ended_at: string | null;
          id: string;
          peak_viewers: number;
          pinned_product_id: string | null;
          reminder_count: number;
          scheduled_at: string;
          seller_id: string;
          size_tags: string[];
          started_at: string | null;
          status: Database["public"]["Enums"]["live_status"];
          title: string;
          updated_at: string;
          viewer_count: number;
        };
        ComputedFields: never;
        Insert: {
          category?: Database["public"]["Enums"]["live_category"];
          cover_url?: string | null;
          created_at?: string;
          description?: string | null;
          dominant_size?: string | null;
          ended_at?: string | null;
          id?: string;
          peak_viewers?: number;
          pinned_product_id?: string | null;
          reminder_count?: number;
          scheduled_at?: string;
          seller_id?: string;
          size_tags?: string[];
          started_at?: string | null;
          status?: Database["public"]["Enums"]["live_status"];
          title: string;
          updated_at?: string;
          viewer_count?: number;
        };
        Update: {
          category?: Database["public"]["Enums"]["live_category"];
          cover_url?: string | null;
          created_at?: string;
          description?: string | null;
          dominant_size?: string | null;
          ended_at?: string | null;
          id?: string;
          peak_viewers?: number;
          pinned_product_id?: string | null;
          reminder_count?: number;
          scheduled_at?: string;
          seller_id?: string;
          size_tags?: string[];
          started_at?: string | null;
          status?: Database["public"]["Enums"]["live_status"];
          title?: string;
          updated_at?: string;
          viewer_count?: number;
        };
        Relationships: [
          {
            foreignKeyName: "lives_pinned_product_fk";
            columns: ["pinned_product_id"];
            isOneToOne: false;
            referencedRelation: "products";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "lives_seller_id_fkey";
            columns: ["seller_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      order_items: {
        Row: {
          brand: string | null;
          condition: Database["public"]["Enums"]["item_condition"];
          created_at: string;
          id: string;
          order_id: string;
          package_size: Database["public"]["Enums"]["package_size"];
          photo_url: string | null;
          price_cents: number;
          product_id: string;
          size_tag: string;
          title: string;
        };
        ComputedFields: never;
        Insert: {
          brand?: string | null;
          condition: Database["public"]["Enums"]["item_condition"];
          created_at?: string;
          id?: string;
          order_id: string;
          package_size: Database["public"]["Enums"]["package_size"];
          photo_url?: string | null;
          price_cents: number;
          product_id: string;
          size_tag: string;
          title: string;
        };
        Update: {
          brand?: string | null;
          condition?: Database["public"]["Enums"]["item_condition"];
          created_at?: string;
          id?: string;
          order_id?: string;
          package_size?: Database["public"]["Enums"]["package_size"];
          photo_url?: string | null;
          price_cents?: number;
          product_id?: string;
          size_tag?: string;
          title?: string;
        };
        Relationships: [
          {
            foreignKeyName: "order_items_order_id_fkey";
            columns: ["order_id"];
            isOneToOne: false;
            referencedRelation: "orders";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "order_items_product_id_fkey";
            columns: ["product_id"];
            isOneToOne: true;
            referencedRelation: "products";
            referencedColumns: ["id"];
          },
        ];
      };
      orders: {
        Row: {
          auto_release_at: string | null;
          buyer_id: string;
          cancel_reason: string | null;
          cancelled_at: string | null;
          carrier: string | null;
          commission_bps: number;
          created_at: string;
          currency: string;
          delivered_at: string | null;
          funds_released_at: string | null;
          id: string;
          item_count: number;
          items_total_cents: number;
          label_generated_at: string | null;
          label_url: string | null;
          live_id: string;
          paid_at: string | null;
          payment_due_at: string | null;
          platform_fee_cents: number | null;
          received_at: string | null;
          reference: string;
          relay_point: Json | null;
          seller_id: string;
          seller_payout_cents: number | null;
          shipped_at: string | null;
          shipping_cents: number;
          status: Database["public"]["Enums"]["order_status"];
          stripe_charge_id: string | null;
          stripe_payment_intent_id: string | null;
          stripe_transfer_id: string | null;
          total_cents: number | null;
          tracking_number: string | null;
          tracking_url: string | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          auto_release_at?: string | null;
          buyer_id: string;
          cancel_reason?: string | null;
          cancelled_at?: string | null;
          carrier?: string | null;
          commission_bps?: number;
          created_at?: string;
          currency?: string;
          delivered_at?: string | null;
          funds_released_at?: string | null;
          id?: string;
          item_count?: number;
          items_total_cents?: number;
          label_generated_at?: string | null;
          label_url?: string | null;
          live_id: string;
          paid_at?: string | null;
          payment_due_at?: string | null;
          platform_fee_cents?: never;
          received_at?: string | null;
          reference?: string;
          relay_point?: Json | null;
          seller_id: string;
          seller_payout_cents?: never;
          shipped_at?: string | null;
          shipping_cents?: number;
          status?: Database["public"]["Enums"]["order_status"];
          stripe_charge_id?: string | null;
          stripe_payment_intent_id?: string | null;
          stripe_transfer_id?: string | null;
          total_cents?: never;
          tracking_number?: string | null;
          tracking_url?: string | null;
          updated_at?: string;
        };
        Update: {
          auto_release_at?: string | null;
          buyer_id?: string;
          cancel_reason?: string | null;
          cancelled_at?: string | null;
          carrier?: string | null;
          commission_bps?: number;
          created_at?: string;
          currency?: string;
          delivered_at?: string | null;
          funds_released_at?: string | null;
          id?: string;
          item_count?: number;
          items_total_cents?: number;
          label_generated_at?: string | null;
          label_url?: string | null;
          live_id?: string;
          paid_at?: string | null;
          payment_due_at?: string | null;
          platform_fee_cents?: never;
          received_at?: string | null;
          reference?: string;
          relay_point?: Json | null;
          seller_id?: string;
          seller_payout_cents?: never;
          shipped_at?: string | null;
          shipping_cents?: number;
          status?: Database["public"]["Enums"]["order_status"];
          stripe_charge_id?: string | null;
          stripe_payment_intent_id?: string | null;
          stripe_transfer_id?: string | null;
          total_cents?: never;
          tracking_number?: string | null;
          tracking_url?: string | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "orders_buyer_id_fkey";
            columns: ["buyer_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "orders_live_id_fkey";
            columns: ["live_id"];
            isOneToOne: false;
            referencedRelation: "lives";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "orders_seller_id_fkey";
            columns: ["seller_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      products: {
        Row: {
          auction_duration_s: number;
          auction_ends_at: string | null;
          bid_count: number;
          bid_increment_cents: number;
          brand: string | null;
          buyer_id: string | null;
          condition: Database["public"]["Enums"]["item_condition"];
          created_at: string;
          current_price_cents: number | null;
          current_winner_id: string | null;
          current_winner_username: string | null;
          id: string;
          live_id: string;
          package_size: Database["public"]["Enums"]["package_size"];
          photo_url: string | null;
          pinned_at: string | null;
          position: number;
          sale_mode: Database["public"]["Enums"]["sale_mode"];
          seller_id: string;
          size_tag: string;
          sold_at: string | null;
          sold_price_cents: number | null;
          start_price_cents: number;
          status: Database["public"]["Enums"]["product_status"];
          title: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          auction_duration_s?: number;
          auction_ends_at?: string | null;
          bid_count?: number;
          bid_increment_cents?: number;
          brand?: string | null;
          buyer_id?: string | null;
          condition: Database["public"]["Enums"]["item_condition"];
          created_at?: string;
          current_price_cents?: number | null;
          current_winner_id?: string | null;
          current_winner_username?: string | null;
          id?: string;
          live_id: string;
          package_size?: Database["public"]["Enums"]["package_size"];
          photo_url?: string | null;
          pinned_at?: string | null;
          position?: number;
          sale_mode: Database["public"]["Enums"]["sale_mode"];
          seller_id?: string;
          size_tag: string;
          sold_at?: string | null;
          sold_price_cents?: number | null;
          start_price_cents: number;
          status?: Database["public"]["Enums"]["product_status"];
          title: string;
          updated_at?: string;
        };
        Update: {
          auction_duration_s?: number;
          auction_ends_at?: string | null;
          bid_count?: number;
          bid_increment_cents?: number;
          brand?: string | null;
          buyer_id?: string | null;
          condition?: Database["public"]["Enums"]["item_condition"];
          created_at?: string;
          current_price_cents?: number | null;
          current_winner_id?: string | null;
          current_winner_username?: string | null;
          id?: string;
          live_id?: string;
          package_size?: Database["public"]["Enums"]["package_size"];
          photo_url?: string | null;
          pinned_at?: string | null;
          position?: number;
          sale_mode?: Database["public"]["Enums"]["sale_mode"];
          seller_id?: string;
          size_tag?: string;
          sold_at?: string | null;
          sold_price_cents?: number | null;
          start_price_cents?: number;
          status?: Database["public"]["Enums"]["product_status"];
          title?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "products_buyer_id_fkey";
            columns: ["buyer_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "products_current_winner_id_fkey";
            columns: ["current_winner_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "products_live_id_fkey";
            columns: ["live_id"];
            isOneToOne: false;
            referencedRelation: "lives";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "products_seller_id_fkey";
            columns: ["seller_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      profiles: {
        Row: {
          avatar_url: string | null;
          bio: string | null;
          created_at: string;
          display_name: string | null;
          id: string;
          is_seller: boolean;
          sales_count: number;
          updated_at: string;
          username: string;
        };
        ComputedFields: never;
        Insert: {
          avatar_url?: string | null;
          bio?: string | null;
          created_at?: string;
          display_name?: string | null;
          id: string;
          is_seller?: boolean;
          sales_count?: number;
          updated_at?: string;
          username: string;
        };
        Update: {
          avatar_url?: string | null;
          bio?: string | null;
          created_at?: string;
          display_name?: string | null;
          id?: string;
          is_seller?: boolean;
          sales_count?: number;
          updated_at?: string;
          username?: string;
        };
        Relationships: [];
      };
      profiles_private: {
        Row: {
          created_at: string;
          default_payment_method_id: string | null;
          default_relay_point: Json | null;
          fav_sizes: string[];
          has_payment_method: boolean;
          id: string;
          stripe_account_id: string | null;
          stripe_charges_enabled: boolean;
          stripe_customer_id: string | null;
          stripe_details_submitted: boolean;
          stripe_payouts_enabled: boolean;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          default_payment_method_id?: string | null;
          default_relay_point?: Json | null;
          fav_sizes?: string[];
          has_payment_method?: boolean;
          id: string;
          stripe_account_id?: string | null;
          stripe_charges_enabled?: boolean;
          stripe_customer_id?: string | null;
          stripe_details_submitted?: boolean;
          stripe_payouts_enabled?: boolean;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          default_payment_method_id?: string | null;
          default_relay_point?: Json | null;
          fav_sizes?: string[];
          has_payment_method?: boolean;
          id?: string;
          stripe_account_id?: string | null;
          stripe_charges_enabled?: boolean;
          stripe_customer_id?: string | null;
          stripe_details_submitted?: boolean;
          stripe_payouts_enabled?: boolean;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "profiles_private_id_fkey";
            columns: ["id"];
            isOneToOne: true;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      push_subscriptions: {
        Row: {
          auth: string;
          created_at: string;
          endpoint: string;
          id: number;
          p256dh: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          auth: string;
          created_at?: string;
          endpoint: string;
          id?: never;
          p256dh: string;
          user_id?: string;
        };
        Update: {
          auth?: string;
          created_at?: string;
          endpoint?: string;
          id?: never;
          p256dh?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "push_subscriptions_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      seller_bans: {
        Row: {
          created_at: string;
          seller_id: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          seller_id?: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          seller_id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "seller_bans_seller_id_fkey";
            columns: ["seller_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "seller_bans_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      stripe_events: {
        Row: {
          id: string;
          payload: NonNullable<Json>;
          processed_at: string | null;
          received_at: string;
          type: string;
        };
        ComputedFields: never;
        Insert: {
          id: string;
          payload: NonNullable<Json>;
          processed_at?: string | null;
          received_at?: string;
          type: string;
        };
        Update: {
          id?: string;
          payload?: NonNullable<Json>;
          processed_at?: string | null;
          received_at?: string;
          type?: string;
        };
        Relationships: [];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      are_valid_size_tags: { Args: { arr: string[] }; Returns: boolean };
      buy_now: { Args: { p_product_id: string }; Returns: string };
      cancel_live: { Args: { p_live_id: string }; Returns: undefined };
      close_auction: {
        Args: { p_product_id: string };
        Returns: {
          auction_duration_s: number;
          auction_ends_at: string | null;
          bid_count: number;
          bid_increment_cents: number;
          brand: string | null;
          buyer_id: string | null;
          condition: Database["public"]["Enums"]["item_condition"];
          created_at: string;
          current_price_cents: number | null;
          current_winner_id: string | null;
          current_winner_username: string | null;
          id: string;
          live_id: string;
          package_size: Database["public"]["Enums"]["package_size"];
          photo_url: string | null;
          pinned_at: string | null;
          position: number;
          sale_mode: Database["public"]["Enums"]["sale_mode"];
          seller_id: string;
          size_tag: string;
          sold_at: string | null;
          sold_price_cents: number | null;
          start_price_cents: number;
          status: Database["public"]["Enums"]["product_status"];
          title: string;
          updated_at: string;
        };
        SetofOptions: {
          from: "*";
          to: "products";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      end_live: { Args: { p_live_id: string }; Returns: undefined };
      go_live: {
        Args: { p_live_id: string };
        Returns: {
          category: Database["public"]["Enums"]["live_category"];
          cover_url: string | null;
          created_at: string;
          description: string | null;
          dominant_size: string | null;
          ended_at: string | null;
          id: string;
          peak_viewers: number;
          pinned_product_id: string | null;
          reminder_count: number;
          scheduled_at: string;
          seller_id: string;
          size_tags: string[];
          started_at: string | null;
          status: Database["public"]["Enums"]["live_status"];
          title: string;
          updated_at: string;
          viewer_count: number;
        };
        SetofOptions: {
          from: "*";
          to: "lives";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      is_valid_size_tag: { Args: { t: string }; Returns: boolean };
      pin_product: {
        Args: { p_live_id: string; p_product_id: string };
        Returns: undefined;
      };
      place_bid: {
        Args: { p_amount_cents: number; p_product_id: string };
        Returns: {
          auction_duration_s: number;
          auction_ends_at: string | null;
          bid_count: number;
          bid_increment_cents: number;
          brand: string | null;
          buyer_id: string | null;
          condition: Database["public"]["Enums"]["item_condition"];
          created_at: string;
          current_price_cents: number | null;
          current_winner_id: string | null;
          current_winner_username: string | null;
          id: string;
          live_id: string;
          package_size: Database["public"]["Enums"]["package_size"];
          photo_url: string | null;
          pinned_at: string | null;
          position: number;
          sale_mode: Database["public"]["Enums"]["sale_mode"];
          seller_id: string;
          size_tag: string;
          sold_at: string | null;
          sold_price_cents: number | null;
          start_price_cents: number;
          status: Database["public"]["Enums"]["product_status"];
          title: string;
          updated_at: string;
        };
        SetofOptions: {
          from: "*";
          to: "products";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      server_now: { Args: Record<PropertyKey, never>; Returns: string };
      service_end_live: { Args: { p_live_id: string }; Returns: undefined };
      start_auction: {
        Args: { p_product_id: string };
        Returns: {
          auction_duration_s: number;
          auction_ends_at: string | null;
          bid_count: number;
          bid_increment_cents: number;
          brand: string | null;
          buyer_id: string | null;
          condition: Database["public"]["Enums"]["item_condition"];
          created_at: string;
          current_price_cents: number | null;
          current_winner_id: string | null;
          current_winner_username: string | null;
          id: string;
          live_id: string;
          package_size: Database["public"]["Enums"]["package_size"];
          photo_url: string | null;
          pinned_at: string | null;
          position: number;
          sale_mode: Database["public"]["Enums"]["sale_mode"];
          seller_id: string;
          size_tag: string;
          sold_at: string | null;
          sold_price_cents: number | null;
          start_price_cents: number;
          status: Database["public"]["Enums"]["product_status"];
          title: string;
          updated_at: string;
        };
        SetofOptions: {
          from: "*";
          to: "products";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
    };
    Enums: {
      chat_kind: "message" | "system";
      item_condition:
        | "neuf_avec_etiquette"
        | "neuf_sans_etiquette"
        | "tres_bon_etat"
        | "bon_etat"
        | "satisfaisant";
      live_category:
        | "vintage"
        | "streetwear"
        | "luxe"
        | "casual"
        | "sport"
        | "autre";
      live_status: "scheduled" | "live" | "ended" | "cancelled";
      order_status:
        | "cart"
        | "pending_payment"
        | "paid"
        | "label_generated"
        | "shipped"
        | "delivered"
        | "received"
        | "funds_released"
        | "cancelled"
        | "refunded"
        | "disputed";
      package_size: "small" | "medium" | "large";
      product_status: "draft" | "active" | "sold" | "unsold" | "withdrawn";
      sale_mode: "fixed" | "auction";
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<
  keyof Database,
  "public"
>];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {
      chat_kind: ["message", "system"],
      item_condition: [
        "neuf_avec_etiquette",
        "neuf_sans_etiquette",
        "tres_bon_etat",
        "bon_etat",
        "satisfaisant",
      ],
      live_category: [
        "vintage",
        "streetwear",
        "luxe",
        "casual",
        "sport",
        "autre",
      ],
      live_status: ["scheduled", "live", "ended", "cancelled"],
      order_status: [
        "cart",
        "pending_payment",
        "paid",
        "label_generated",
        "shipped",
        "delivered",
        "received",
        "funds_released",
        "cancelled",
        "refunded",
        "disputed",
      ],
      package_size: ["small", "medium", "large"],
      product_status: ["draft", "active", "sold", "unsold", "withdrawn"],
      sale_mode: ["fixed", "auction"],
    },
  },
} as const;
