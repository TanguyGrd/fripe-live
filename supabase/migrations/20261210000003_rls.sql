-- =====================================================================
-- 03_rls.sql — Row Level Security + droits par colonne
-- Principe : les clients n'écrivent que les colonnes autorisées ; tout ce
-- qui touche à l'argent ou aux enchères passe par les RPC ou le serveur.
-- =====================================================================
alter table public.profiles           enable row level security;
alter table public.profiles_private   enable row level security;
alter table public.lives              enable row level security;
alter table public.products           enable row level security;
alter table public.bids               enable row level security;
alter table public.chat_messages      enable row level security;
alter table public.orders             enable row level security;
alter table public.order_items        enable row level security;
alter table public.live_reminders     enable row level security;
alter table public.seller_bans        enable row level security;
alter table public.push_subscriptions enable row level security;
alter table public.stripe_events      enable row level security;

-- ===== profiles : lecture publique, l'utilisateur modifie son profil =====
create policy profiles_read on public.profiles for select to anon, authenticated using (true);
create policy profiles_update_own on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));
revoke insert, update, delete on public.profiles from anon, authenticated;
grant update (username, display_name, avatar_url, bio) on public.profiles to authenticated;

-- ===== profiles_private : propriétaire uniquement (Stripe en lecture seule) =====
create policy pp_read_own on public.profiles_private for select to authenticated
  using (id = (select auth.uid()));
create policy pp_update_own on public.profiles_private for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));
revoke all on public.profiles_private from anon;
revoke insert, update, delete on public.profiles_private from authenticated;
grant update (fav_sizes, default_relay_point) on public.profiles_private to authenticated;

-- ===== lives =====
create policy lives_read on public.lives for select to anon, authenticated
  using (status <> 'cancelled' or seller_id = (select auth.uid()));
create policy lives_insert_seller on public.lives for insert to authenticated
  with check (seller_id = (select auth.uid())
              and exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.is_seller));
create policy lives_update_own on public.lives for update to authenticated
  using (seller_id = (select auth.uid()) and status in ('scheduled','live'))
  with check (seller_id = (select auth.uid()));
revoke insert, update, delete on public.lives from anon, authenticated;
grant insert (seller_id, title, description, category, dominant_size, size_tags, cover_url, scheduled_at)
  on public.lives to authenticated;
grant update (title, description, category, dominant_size, size_tags, cover_url, scheduled_at)
  on public.lives to authenticated;                      -- statut : uniquement via go_live/end_live/cancel_live

-- ===== products =====
create policy products_read on public.products for select to anon, authenticated
  using (status <> 'draft' or pinned_at is not null or seller_id = (select auth.uid()));
create policy products_insert_own_live on public.products for insert to authenticated
  with check (seller_id = (select auth.uid())
              and exists (select 1 from public.lives l
                          where l.id = live_id and l.seller_id = (select auth.uid())
                            and l.status in ('scheduled','live')));
create policy products_update_own_draft on public.products for update to authenticated
  using (seller_id = (select auth.uid()) and status in ('draft','unsold'))
  with check (seller_id = (select auth.uid()));
create policy products_delete_own_draft on public.products for delete to authenticated
  using (seller_id = (select auth.uid()) and status = 'draft' and pinned_at is null);
revoke insert, update, delete on public.products from anon, authenticated;
grant insert (live_id, seller_id, title, brand, size_tag, condition, photo_url, package_size, position,
              sale_mode, start_price_cents, bid_increment_cents, auction_duration_s) on public.products to authenticated;
grant update (title, brand, size_tag, condition, photo_url, package_size, position,
              sale_mode, start_price_cents, bid_increment_cents, auction_duration_s) on public.products to authenticated;
grant delete on public.products to authenticated;
-- prix courant, meneur, chrono, statut : uniquement via place_bid / start_auction / pin_product / close_auction

-- ===== bids : lecture publique, écriture UNIQUEMENT via place_bid =====
create policy bids_read on public.bids for select to anon, authenticated using (true);
revoke insert, update, delete on public.bids from anon, authenticated;

-- ===== chat_messages =====
create policy chat_read on public.chat_messages for select to anon, authenticated using (true);
create policy chat_insert on public.chat_messages for insert to authenticated
  with check (
    user_id = (select auth.uid()) and kind = 'message'
    and exists (select 1 from public.lives l
                where l.id = live_id and l.status = 'live'
                  and not exists (select 1 from public.seller_bans b
                                  where b.seller_id = l.seller_id and b.user_id = (select auth.uid()))));
create policy chat_delete on public.chat_messages for delete to authenticated
  using (user_id = (select auth.uid())
         or exists (select 1 from public.lives l where l.id = live_id and l.seller_id = (select auth.uid())));
revoke insert, update, delete on public.chat_messages from anon, authenticated;
grant insert (live_id, body) on public.chat_messages to authenticated;
grant delete on public.chat_messages to authenticated;

-- ===== orders / order_items : lecture acheteur & vendeur, écriture serveur uniquement =====
create policy orders_read_parties on public.orders for select to authenticated
  using (buyer_id = (select auth.uid()) or seller_id = (select auth.uid()));
revoke all on public.orders from anon;
revoke insert, update, delete on public.orders from authenticated;

create policy order_items_read_parties on public.order_items for select to authenticated
  using (exists (select 1 from public.orders o where o.id = order_id
                 and (o.buyer_id = (select auth.uid()) or o.seller_id = (select auth.uid()))));
revoke all on public.order_items from anon;
revoke insert, update, delete on public.order_items from authenticated;

-- ===== live_reminders =====
create policy reminders_own on public.live_reminders for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
revoke all on public.live_reminders from anon;
revoke insert, update on public.live_reminders from authenticated;
grant insert (live_id) on public.live_reminders to authenticated;

-- ===== seller_bans =====
create policy bans_read on public.seller_bans for select to authenticated
  using (seller_id = (select auth.uid()) or user_id = (select auth.uid()));
create policy bans_insert on public.seller_bans for insert to authenticated
  with check (seller_id = (select auth.uid()));
create policy bans_delete on public.seller_bans for delete to authenticated
  using (seller_id = (select auth.uid()));
revoke all on public.seller_bans from anon;
revoke update on public.seller_bans from authenticated;

-- ===== push_subscriptions =====
create policy push_own on public.push_subscriptions for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
revoke all on public.push_subscriptions from anon;
revoke update on public.push_subscriptions from authenticated;

-- ===== stripe_events : service_role uniquement (aucune policy) =====
revoke all on public.stripe_events from anon, authenticated;
