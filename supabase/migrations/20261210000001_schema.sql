-- =====================================================================
-- 01_schema.sql — Types, tables, index
-- Fripe Live : live shopping de vêtements de seconde main
-- =====================================================================
create schema if not exists private;                 -- fonctions internes, non exposées par l'API
revoke all on schema private from public, anon, authenticated;

-- ---------- Types énumérés ----------
create type public.live_status    as enum ('scheduled','live','ended','cancelled');
create type public.live_category  as enum ('vintage','streetwear','luxe','casual','sport','autre');
create type public.item_condition as enum ('neuf_avec_etiquette','neuf_sans_etiquette','tres_bon_etat','bon_etat','satisfaisant');
create type public.sale_mode      as enum ('fixed','auction');
create type public.product_status as enum ('draft','active','sold','unsold','withdrawn');
create type public.package_size   as enum ('small','medium','large');
create type public.chat_kind      as enum ('message','system');
create type public.order_status   as enum (
  'cart',             -- panier ouvert pendant le live
  'pending_payment',  -- PaymentIntent créé, en attente de confirmation
  'paid',             -- Payé (fonds bloqués côté plateforme)
  'label_generated',  -- Étiquette générée
  'shipped',          -- Expédié
  'delivered',        -- Livré au point relais (événement transporteur)
  'received',         -- Reçu et validé par l'acheteur
  'funds_released',   -- Fonds débloqués au vendeur (Transfer Stripe)
  'cancelled','refunded','disputed');

-- ---------- Référentiel de tailles ----------
-- Format « famille:taille » pour éviter les collisions (pantalon 38 ≠ chaussure 38)
create function public.is_valid_size_tag(t text) returns boolean
language sql immutable parallel safe set search_path = '' as $$
  select t ~ '^top:(XS|S|M|L|XL|XXL)$'
      or t ~ '^bottom:(34|36|38|40|42|44|46|48)$'
      or t ~ '^shoes:(3[6-9]|4[0-6])$'
      or t = 'accessory:TU';
$$;

create function public.are_valid_size_tags(arr text[]) returns boolean
language sql immutable parallel safe set search_path = '' as $$
  select coalesce(bool_and(public.is_valid_size_tag(x)), true) from unnest(arr) as x;
$$;

-- ---------- Profils (rôle de la table « users ») ----------
create table public.profiles (
  id            uuid primary key references auth.users(id) on delete cascade,
  username      text not null unique check (username ~ '^[a-z0-9_.]{3,24}$'),
  display_name  text check (char_length(display_name) <= 50),
  avatar_url    text,
  bio           text check (char_length(bio) <= 300),
  is_seller     boolean not null default false,  -- true via webhook Stripe (compte Connect actif)
  sales_count   integer not null default 0,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create table public.profiles_private (
  id                        uuid primary key references public.profiles(id) on delete cascade,
  fav_sizes                 text[] not null default '{}' check (public.are_valid_size_tags(fav_sizes)),  -- « Ma Taille »
  default_relay_point       jsonb check (default_relay_point is null or jsonb_typeof(default_relay_point) = 'object'),
  stripe_customer_id        text unique,          -- acheteur
  default_payment_method_id text,
  has_payment_method        boolean not null default false,
  stripe_account_id         text unique,          -- vendeur (Connect Express)
  stripe_charges_enabled    boolean not null default false,
  stripe_payouts_enabled    boolean not null default false,
  stripe_details_submitted  boolean not null default false,
  created_at                timestamptz not null default now(),
  updated_at                timestamptz not null default now()
);

-- ---------- Lives ----------
create table public.lives (
  id                 uuid primary key default gen_random_uuid(),
  seller_id          uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  title              text not null check (char_length(title) between 3 and 80),
  description        text check (char_length(description) <= 500),
  category           public.live_category not null default 'autre',
  dominant_size      text check (dominant_size is null or public.is_valid_size_tag(dominant_size)),
  size_tags          text[] not null default '{}' check (public.are_valid_size_tags(size_tags)), -- filtre « À ma taille »
  cover_url          text,
  status             public.live_status not null default 'scheduled',
  scheduled_at       timestamptz not null default now(),
  started_at         timestamptz,
  ended_at           timestamptz,
  viewer_count       integer not null default 0,   -- mis à jour par le webhook LiveKit
  peak_viewers       integer not null default 0,
  reminder_count     integer not null default 0,   -- « 124 personnes attendent ce live »
  pinned_product_id  uuid,                         -- FK ajoutée plus bas (référence circulaire)
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);

-- ---------- Articles ----------
create table public.products (
  id                      uuid primary key default gen_random_uuid(),
  live_id                 uuid not null references public.lives(id) on delete cascade,
  seller_id               uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  title                   text not null check (char_length(title) between 2 and 60),
  brand                   text check (char_length(brand) <= 40),
  size_tag                text not null check (public.is_valid_size_tag(size_tag)),
  condition               public.item_condition not null,
  photo_url               text,                     -- capture du flux ou photo
  package_size            public.package_size not null default 'medium',
  position                integer not null default 0,
  sale_mode               public.sale_mode not null,
  start_price_cents       integer not null check (start_price_cents between 100 and 1000000),
  bid_increment_cents     integer not null default 200 check (bid_increment_cents between 100 and 5000),
  auction_duration_s      integer not null default 30 check (auction_duration_s between 10 and 120),
  status                  public.product_status not null default 'draft',
  pinned_at               timestamptz,              -- non nul = déjà montré au public
  current_price_cents     integer,
  current_winner_id       uuid references public.profiles(id),
  current_winner_username text,
  bid_count               integer not null default 0,
  auction_ends_at         timestamptz,
  buyer_id                uuid references public.profiles(id),
  sold_price_cents        integer,
  sold_at                 timestamptz,
  created_at              timestamptz not null default now(),
  updated_at              timestamptz not null default now()
);

alter table public.lives
  add constraint lives_pinned_product_fk
  foreign key (pinned_product_id) references public.products(id) on delete set null;

-- ---------- Enchères (journal immuable) ----------
create table public.bids (
  id               bigint generated always as identity primary key,
  product_id       uuid not null references public.products(id) on delete cascade,
  live_id          uuid not null references public.lives(id) on delete cascade,
  bidder_id        uuid not null references public.profiles(id) on delete cascade,
  bidder_username  text not null,
  amount_cents     integer not null check (amount_cents > 0),
  created_at       timestamptz not null default now()
);

-- ---------- Chat ----------
create table public.chat_messages (
  id          bigint generated always as identity primary key,
  live_id     uuid not null references public.lives(id) on delete cascade,
  user_id     uuid default auth.uid() references public.profiles(id) on delete cascade,
  username    text,          -- dénormalisé (trigger) : pas de jointure à chaque message
  avatar_url  text,
  kind        public.chat_kind not null default 'message',
  body        text not null check (char_length(btrim(body)) between 1 and 200),
  created_at  timestamptz not null default now(),
  constraint chat_author_chk check (kind = 'system' or user_id is not null)
);

-- ---------- Commandes (panier unique par acheteur et par live) ----------
create table public.orders (
  id                        uuid primary key default gen_random_uuid(),
  reference                 text not null unique
                              default ('CMD-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8))),
  buyer_id                  uuid not null references public.profiles(id),
  seller_id                 uuid not null references public.profiles(id),
  live_id                   uuid not null references public.lives(id),
  status                    public.order_status not null default 'cart',
  item_count                integer not null default 0,
  items_total_cents         integer not null default 0 check (items_total_cents >= 0),
  shipping_cents            integer not null default 0 check (shipping_cents >= 0),
  commission_bps            integer not null default 800 check (commission_bps between 0 and 5000), -- 8 %
  platform_fee_cents        integer generated always as
                              (((items_total_cents::bigint * commission_bps + 5000) / 10000)::integer) stored,
  seller_payout_cents       integer generated always as
                              ((items_total_cents - (items_total_cents::bigint * commission_bps + 5000) / 10000)::integer) stored,
  total_cents               integer generated always as (items_total_cents + shipping_cents) stored,
  currency                  text not null default 'eur',
  relay_point               jsonb,    -- {provider,id,name,address,postal_code,city,country,lat,lng}
  carrier                   text,
  tracking_number           text,
  tracking_url              text,
  label_url                 text,
  stripe_payment_intent_id  text unique,
  stripe_charge_id          text,
  stripe_transfer_id        text unique,
  payment_due_at            timestamptz,
  paid_at                   timestamptz,
  label_generated_at        timestamptz,
  shipped_at                timestamptz,
  delivered_at              timestamptz,
  received_at               timestamptz,
  funds_released_at         timestamptz,
  cancelled_at              timestamptz,
  auto_release_at           timestamptz,
  cancel_reason             text,
  created_at                timestamptz not null default now(),
  updated_at                timestamptz not null default now()
);

create table public.order_items (
  id            uuid primary key default gen_random_uuid(),
  order_id      uuid not null references public.orders(id) on delete cascade,
  product_id    uuid not null unique references public.products(id),  -- un article n'est vendu qu'une fois
  price_cents   integer not null check (price_cents > 0),
  -- instantané de l'article au moment de la vente
  title         text not null,
  brand         text,
  size_tag      text not null,
  condition     public.item_condition not null,
  photo_url     text,
  package_size  public.package_size not null,
  created_at    timestamptz not null default now()
);

-- ---------- Tables annexes ----------
create table public.live_reminders (          -- bouton « Me rappeler »
  user_id     uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  live_id     uuid not null references public.lives(id) on delete cascade,
  notified_at timestamptz,
  created_at  timestamptz not null default now(),
  primary key (user_id, live_id)
);

create table public.seller_bans (             -- modération : bloquer un utilisateur du chat/enchères
  seller_id   uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  user_id     uuid not null references public.profiles(id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (seller_id, user_id)
);

create table public.push_subscriptions (      -- Web Push (PWA)
  id          bigint generated always as identity primary key,
  user_id     uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  endpoint    text not null unique,
  p256dh      text not null,
  auth        text not null,
  created_at  timestamptz not null default now()
);

create table public.stripe_events (           -- idempotence des webhooks
  id            text primary key,             -- evt_…
  type          text not null,
  payload       jsonb not null,
  received_at   timestamptz not null default now(),
  processed_at  timestamptz
);

-- ---------- Index ----------
create index lives_status_started_idx    on public.lives (status, started_at desc);
create index lives_status_scheduled_idx  on public.lives (status, scheduled_at);
create index lives_size_tags_gin         on public.lives using gin (size_tags);
create index lives_seller_idx            on public.lives (seller_id, created_at desc);
create unique index lives_one_running_per_seller on public.lives (seller_id) where status = 'live';
create index products_live_idx           on public.products (live_id, status, position);
create index products_running_auctions   on public.products (auction_ends_at)
  where status = 'active' and sale_mode = 'auction';
create index bids_product_idx            on public.bids (product_id, amount_cents desc);
create index chat_live_idx               on public.chat_messages (live_id, created_at desc);
create index chat_ratelimit_idx          on public.chat_messages (user_id, live_id, created_at desc);
create unique index orders_one_cart_per_live on public.orders (buyer_id, live_id) where status = 'cart';
create index orders_buyer_idx            on public.orders (buyer_id, created_at desc);
create index orders_seller_idx           on public.orders (seller_id, status);
create index orders_due_idx              on public.orders (payment_due_at) where status in ('cart','pending_payment');
create index orders_autorelease_idx      on public.orders (auto_release_at) where status in ('shipped','delivered');
create index order_items_order_idx       on public.order_items (order_id);
create index reminders_live_idx          on public.live_reminders (live_id) where notified_at is null;
