-- =====================================================================
-- 02_functions_triggers.sql — triggers, logique d'enchères, RPC
-- =====================================================================

-- ---------- Utilitaires ----------
-- clock_timestamp() (et non now()) : horodatage pris APRÈS le verrou de ligne, donc strictement
-- croissant pour une même ligne → le client peut ignorer un événement temps réel arrivé en retard.
create function private.tg_set_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin new.updated_at := clock_timestamp(); return new; end; $$;

create trigger set_updated_at before update on public.profiles         for each row execute function private.tg_set_updated_at();
create trigger set_updated_at before update on public.profiles_private for each row execute function private.tg_set_updated_at();
create trigger set_updated_at before update on public.lives            for each row execute function private.tg_set_updated_at();
create trigger set_updated_at before update on public.products         for each row execute function private.tg_set_updated_at();
create trigger set_updated_at before update on public.orders           for each row execute function private.tg_set_updated_at();

create function private.fmt_eur(c integer) returns text
language sql immutable set search_path = '' as $$
  select case when c % 100 = 0 then (c / 100)::text
              else replace(to_char(c / 100.0, 'FM999999990.00'), '.', ',') end || ' €';
$$;

create function private.system_message(p_live_id uuid, p_body text) returns void
language sql security definer set search_path = '' as $$
  insert into public.chat_messages (live_id, user_id, kind, body)
  values (p_live_id, null, 'system', left(p_body, 200));
$$;

-- ---------- Création automatique du profil à l'inscription (email / Google) ----------
create function private.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_base text;
  v_username text;
begin
  v_base := regexp_replace(lower(coalesce(new.raw_user_meta_data->>'username',
                                          split_part(new.email, '@', 1), 'membre')), '[^a-z0-9_.]', '', 'g');
  v_base := left(v_base, 18);
  if char_length(v_base) < 3 then v_base := 'membre'; end if;
  v_username := v_base;
  while exists (select 1 from public.profiles where username = v_username) loop
    v_username := v_base || '_' || lpad(floor(random() * 10000)::int::text, 4, '0');
  end loop;

  insert into public.profiles (id, username, display_name, avatar_url)
  values (new.id, v_username,
          left(coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', v_username), 50),
          new.raw_user_meta_data->>'avatar_url');
  insert into public.profiles_private (id) values (new.id);
  return new;
end; $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function private.handle_new_user();

-- ---------- Chat : dénormalisation + anti-flood (1 message / seconde) ----------
create function private.tg_chat_before_insert() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.kind = 'message' then
    if exists (select 1 from public.chat_messages
               where user_id = new.user_id and live_id = new.live_id
                 and created_at > now() - interval '1 second') then
      raise exception 'RATE_LIMITED';
    end if;
    select p.username, p.avatar_url into new.username, new.avatar_url
      from public.profiles p where p.id = new.user_id;
    new.body := btrim(new.body);
  end if;
  return new;
end; $$;

create trigger chat_before_insert before insert on public.chat_messages
  for each row execute function private.tg_chat_before_insert();

-- ---------- Tailles présentes dans un live (filtre « À ma taille ») ----------
create function private.tg_products_size_tags() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.lives set size_tags = size_tags || new.size_tag
   where id = new.live_id and not (new.size_tag = any (size_tags));
  return null;
end; $$;

create trigger products_size_tags after insert on public.products
  for each row execute function private.tg_products_size_tags();

-- ---------- Compteur « Me rappeler » ----------
create function private.tg_reminders_count() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    update public.lives set reminder_count = reminder_count + 1 where id = new.live_id;
  else
    update public.lives set reminder_count = greatest(reminder_count - 1, 0) where id = old.live_id;
  end if;
  return null;
end; $$;

create trigger reminders_count after insert or delete on public.live_reminders
  for each row execute function private.tg_reminders_count();

-- ---------- Diffusion temps réel (Broadcast privé « live:<id> ») ----------
create function private.tg_broadcast_live() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_row   jsonb;
  v_topic text;
begin
  v_row   := case when tg_op = 'DELETE' then to_jsonb(old) else to_jsonb(new) end;
  v_topic := 'live:' || (v_row ->> tg_argv[0]);   -- 'id' pour lives, 'live_id' sinon
  -- Les brouillons jamais montrés (articles préparés par le vendeur) ne sont pas diffusés
  if tg_table_name = 'products' and (v_row ->> 'status') = 'draft' and (v_row ->> 'pinned_at') is null then
    return null;
  end if;
  perform realtime.broadcast_changes(v_topic, tg_op, tg_op, tg_table_name, tg_table_schema, new, old);
  return null;
end; $$;

create trigger lives_broadcast    after update                     on public.lives         for each row execute function private.tg_broadcast_live('id');
create trigger products_broadcast after insert or update or delete on public.products      for each row execute function private.tg_broadcast_live('live_id');
create trigger bids_broadcast     after insert                     on public.bids          for each row execute function private.tg_broadcast_live('live_id');
create trigger chat_broadcast     after insert or delete           on public.chat_messages for each row execute function private.tg_broadcast_live('live_id');

-- Commandes : canal privé de l'acheteur et du vendeur (« user:<uuid> ») → panier en direct
create function private.tg_broadcast_order() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform realtime.broadcast_changes('user:' || new.buyer_id::text,  tg_op, tg_op, tg_table_name, tg_table_schema, new, old);
  perform realtime.broadcast_changes('user:' || new.seller_id::text, tg_op, tg_op, tg_table_name, tg_table_schema, new, old);
  return null;
end; $$;

create trigger orders_broadcast after insert or update on public.orders
  for each row execute function private.tg_broadcast_order();

-- ---------- Machine à états des commandes + horodatage ----------
create function private.tg_orders_transition() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.status = old.status then return new; end if;
  if not (
       (old.status = 'cart'            and new.status in ('pending_payment','paid','cancelled'))
    or (old.status = 'pending_payment' and new.status in ('paid','cart','cancelled'))
    or (old.status = 'paid'            and new.status in ('label_generated','shipped','refunded','disputed'))
    or (old.status = 'label_generated' and new.status in ('shipped','refunded','disputed'))
    or (old.status = 'shipped'         and new.status in ('delivered','received','disputed'))
    or (old.status = 'delivered'       and new.status in ('received','disputed'))
    or (old.status = 'received'        and new.status in ('funds_released'))
    or (old.status = 'disputed'        and new.status in ('received','refunded'))
  ) then
    raise exception 'INVALID_ORDER_TRANSITION: % -> %', old.status, new.status;
  end if;

  case new.status
    when 'paid'            then new.paid_at            := coalesce(new.paid_at, now());
    when 'label_generated' then new.label_generated_at := now();
    when 'shipped'         then new.shipped_at         := now();
                                new.auto_release_at    := now() + interval '10 days';
    when 'delivered'       then new.delivered_at       := now();
                                new.auto_release_at    := now() + interval '48 hours';
    when 'received'        then new.received_at        := now();
    when 'funds_released'  then new.funds_released_at  := now();
    when 'cancelled'       then new.cancelled_at       := now();
    when 'disputed'        then new.auto_release_at    := null;   -- gel des fonds
    else null;
  end case;
  return new;
end; $$;

create trigger orders_transition before update of status on public.orders
  for each row execute function private.tg_orders_transition();

create function private.tg_orders_sales_count() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.status = 'funds_released' and old.status <> 'funds_released' then
    update public.profiles set sales_count = sales_count + new.item_count where id = new.seller_id;
  end if;
  return null;
end; $$;

create trigger orders_sales_count after update of status on public.orders
  for each row execute function private.tg_orders_sales_count();

-- =====================================================================
-- Logique métier (internes)
-- =====================================================================
create function private.assert_can_buy(p_user uuid, p_seller uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.profiles_private where id = p_user and has_payment_method) then
    raise exception 'PAYMENT_METHOD_REQUIRED';
  end if;
  if exists (select 1 from public.seller_bans where seller_id = p_seller and user_id = p_user) then
    raise exception 'BANNED_BY_SELLER';
  end if;
end; $$;

-- Ajoute un article vendu au panier unique (acheteur, live) → un seul frais de port
create function private.add_to_cart(p public.products) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_order uuid;
begin
  insert into public.orders (buyer_id, seller_id, live_id)
  values (p.buyer_id, p.seller_id, p.live_id)
  on conflict (buyer_id, live_id) where status = 'cart' do nothing;

  select id into v_order from public.orders
   where buyer_id = p.buyer_id and live_id = p.live_id and status = 'cart'
   for no key update;

  insert into public.order_items
    (order_id, product_id, price_cents, title, brand, size_tag, condition, photo_url, package_size)
  values
    (v_order, p.id, p.sold_price_cents, p.title, p.brand, p.size_tag, p.condition, p.photo_url, p.package_size);

  update public.orders
     set item_count = item_count + 1,
         items_total_cents = items_total_cents + p.sold_price_cents
   where id = v_order;
  return v_order;
end; $$;

create function private.close_auction(p_product_id uuid) returns public.products
language plpgsql security definer set search_path = '' as $$
declare v_p public.products;
begin
  select * into v_p from public.products where id = p_product_id for no key update;
  if not found or v_p.sale_mode <> 'auction' or v_p.status <> 'active'
     or v_p.auction_ends_at is null or clock_timestamp() < v_p.auction_ends_at then
    return v_p;                                  -- idempotent : rien à faire
  end if;

  if v_p.bid_count > 0 then
    update public.products
       set status = 'sold', buyer_id = current_winner_id,
           sold_price_cents = current_price_cents, sold_at = now()
     where id = p_product_id returning * into v_p;
    perform private.add_to_cart(v_p);
    perform private.system_message(v_p.live_id,
      '🔨 Adjugé ! @' || v_p.current_winner_username || ' remporte « ' || v_p.title
      || ' » pour ' || private.fmt_eur(v_p.sold_price_cents));
  else
    update public.products set status = 'unsold' where id = p_product_id returning * into v_p;
    perform private.system_message(v_p.live_id, '⏱️ Pas d''enchère pour « ' || v_p.title || ' »');
  end if;
  return v_p;
end; $$;

create function private.close_expired_auctions() returns integer
language plpgsql security definer set search_path = '' as $$
declare r record; n integer := 0;
begin
  for r in select id from public.products
            where status = 'active' and sale_mode = 'auction' and auction_ends_at <= clock_timestamp()
            for no key update skip locked
  loop
    perform private.close_auction(r.id);
    n := n + 1;
  end loop;
  return n;
end; $$;

create function private.end_live(p_live_id uuid, p_force boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare v_live public.lives;
begin
  select * into v_live from public.lives where id = p_live_id for no key update;
  if not found or v_live.status <> 'live' then return; end if;

  if not p_force and exists (select 1 from public.products
                             where live_id = p_live_id and status = 'active' and sale_mode = 'auction'
                               and auction_ends_at > clock_timestamp()) then
    raise exception 'AUCTION_IN_PROGRESS';
  end if;

  -- Enchères encore ouvertes : adjugées au plus offrant (ou invendues)
  update public.products set auction_ends_at = clock_timestamp()
   where live_id = p_live_id and status = 'active' and sale_mode = 'auction';
  perform private.close_auction(id) from public.products
   where live_id = p_live_id and status = 'active' and sale_mode = 'auction';
  -- Prix fixes non vendus
  update public.products set status = 'unsold' where live_id = p_live_id and status = 'active';

  update public.lives
     set status = 'ended', ended_at = now(), pinned_product_id = null, viewer_count = 0
   where id = p_live_id;

  -- Ouverture du paiement groupé : 24 h pour payer
  update public.orders set payment_due_at = now() + interval '24 hours'
   where live_id = p_live_id and status = 'cart';
end; $$;

create function private.end_stale_lives() returns void
language plpgsql security definer set search_path = '' as $$
declare r record;
begin
  for r in select id from public.lives where status = 'live' and started_at < now() - interval '8 hours' loop
    perform private.end_live(r.id, true);
  end loop;
end; $$;

-- =====================================================================
-- RPC publiques (appelées depuis le client via supabase.rpc)
-- =====================================================================
create function public.server_now() returns timestamptz
language sql volatile set search_path = '' as $$ select clock_timestamp(); $$;

-- ENCHÉRIR ------------------------------------------------------------
create function public.place_bid(p_product_id uuid, p_amount_cents integer)
returns public.products
language plpgsql security definer set search_path = '' as $$
declare
  c_snipe_window constant interval := interval '5 seconds';  -- fenêtre anti-sniping
  c_extension    constant interval := interval '5 seconds';  -- prolongation
  v_user     uuid := auth.uid();
  v_now      timestamptz;
  v_p        public.products;
  v_min      integer;
  v_username text;
begin
  if v_user is null then raise exception 'AUTH_REQUIRED'; end if;

  select * into v_p from public.products where id = p_product_id for no key update;  -- verrou
  if not found then raise exception 'PRODUCT_NOT_FOUND'; end if;
  v_now := clock_timestamp();                                                          -- après le verrou

  if v_p.sale_mode <> 'auction' or v_p.status <> 'active' or v_p.auction_ends_at is null then
    raise exception 'AUCTION_NOT_RUNNING';
  end if;
  if v_now >= v_p.auction_ends_at then raise exception 'AUCTION_ENDED'; end if;
  if v_p.seller_id = v_user then raise exception 'SELLER_CANNOT_BID'; end if;
  if v_p.current_winner_id = v_user then raise exception 'ALREADY_HIGHEST_BIDDER'; end if;
  perform private.assert_can_buy(v_user, v_p.seller_id);

  v_min := case when v_p.bid_count = 0 then v_p.start_price_cents
                else v_p.current_price_cents + v_p.bid_increment_cents end;
  if p_amount_cents < v_min then
    raise exception 'BID_TOO_LOW' using detail = v_min::text;   -- le client affiche le nouveau minimum
  end if;

  select username into v_username from public.profiles where id = v_user;

  insert into public.bids (product_id, live_id, bidder_id, bidder_username, amount_cents)
  values (v_p.id, v_p.live_id, v_user, v_username, p_amount_cents);

  update public.products set
    current_price_cents     = p_amount_cents,
    current_winner_id       = v_user,
    current_winner_username = v_username,
    bid_count               = bid_count + 1,
    auction_ends_at         = case when auction_ends_at - v_now < c_snipe_window
                                   then auction_ends_at + c_extension
                                   else auction_ends_at end
  where id = v_p.id
  returning * into v_p;

  return v_p;
end; $$;

-- ACHETER MAINTENANT (prix fixe) ----------------------------------------
create function public.buy_now(p_product_id uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_user  uuid := auth.uid();
  v_p     public.products;
  v_order uuid;
begin
  if v_user is null then raise exception 'AUTH_REQUIRED'; end if;
  select * into v_p from public.products where id = p_product_id for no key update;
  if not found then raise exception 'PRODUCT_NOT_FOUND'; end if;
  if v_p.sale_mode <> 'fixed' or v_p.status <> 'active' then raise exception 'PRODUCT_NOT_AVAILABLE'; end if;
  if v_p.seller_id = v_user then raise exception 'SELLER_CANNOT_BUY'; end if;
  perform private.assert_can_buy(v_user, v_p.seller_id);

  update public.products set
    status = 'sold', buyer_id = v_user, sold_price_cents = start_price_cents, sold_at = now(),
    current_winner_id = v_user,
    current_winner_username = (select username from public.profiles where id = v_user)
  where id = p_product_id returning * into v_p;

  v_order := private.add_to_cart(v_p);
  perform private.system_message(v_p.live_id,
    '🛍️ @' || v_p.current_winner_username || ' a acheté « ' || v_p.title || ' » pour '
    || private.fmt_eur(v_p.sold_price_cents));
  return v_order;
end; $$;

-- ÉPINGLER UN ARTICLE (vendeur) -----------------------------------------
create function public.pin_product(p_live_id uuid, p_product_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare v_live public.lives; v_p public.products;
begin
  select * into v_live from public.lives where id = p_live_id for no key update;
  if not found or v_live.seller_id <> auth.uid() then raise exception 'FORBIDDEN'; end if;
  if v_live.status <> 'live' then raise exception 'LIVE_NOT_RUNNING'; end if;

  -- Pas de changement d'article pendant une enchère en cours
  if v_live.pinned_product_id is not null and v_live.pinned_product_id is distinct from p_product_id
     and exists (select 1 from public.products where id = v_live.pinned_product_id
                   and status = 'active' and sale_mode = 'auction' and auction_ends_at > clock_timestamp()) then
    raise exception 'AUCTION_IN_PROGRESS';
  end if;

  if p_product_id is null then                                   -- désépingler
    update public.lives set pinned_product_id = null where id = p_live_id;
    return;
  end if;

  select * into v_p from public.products where id = p_product_id and live_id = p_live_id for no key update;
  if not found then raise exception 'PRODUCT_NOT_FOUND'; end if;
  if v_p.status in ('sold','withdrawn') then raise exception 'PRODUCT_NOT_AVAILABLE'; end if;

  update public.products set
    pinned_at = now(),
    status = case when sale_mode = 'fixed' and status in ('draft','unsold')
                  then 'active'::public.product_status else status end,      -- prix fixe : achetable
    current_price_cents = case when sale_mode = 'fixed' then start_price_cents else current_price_cents end
  where id = p_product_id;

  update public.lives set pinned_product_id = p_product_id where id = p_live_id;
end; $$;

-- LANCER LE CHRONO (vendeur) --------------------------------------------
create function public.start_auction(p_product_id uuid) returns public.products
language plpgsql security definer set search_path = '' as $$
declare v_p public.products; v_live public.lives;
begin
  select * into v_p from public.products where id = p_product_id for no key update;
  if not found or v_p.seller_id <> auth.uid() then raise exception 'FORBIDDEN'; end if;
  if v_p.sale_mode <> 'auction' then raise exception 'NOT_AN_AUCTION'; end if;
  if v_p.status not in ('draft','unsold') then raise exception 'PRODUCT_NOT_AVAILABLE'; end if;

  select * into v_live from public.lives where id = v_p.live_id;
  if v_live.status <> 'live' then raise exception 'LIVE_NOT_RUNNING'; end if;
  if v_live.pinned_product_id is distinct from v_p.id then raise exception 'PRODUCT_NOT_PINNED'; end if;

  update public.products set
    status = 'active', current_price_cents = start_price_cents,
    current_winner_id = null, current_winner_username = null, bid_count = 0,
    auction_ends_at = clock_timestamp() + make_interval(secs => auction_duration_s)
  where id = p_product_id returning * into v_p;
  return v_p;
end; $$;

-- CLÔTURE (appelable par tous à 0 s, idempotente) -------------------------
create function public.close_auction(p_product_id uuid) returns public.products
language sql security definer set search_path = '' as $$
  select private.close_auction(p_product_id);
$$;

-- CYCLE DE VIE DU LIVE ----------------------------------------------------
create function public.go_live(p_live_id uuid) returns public.lives
language plpgsql security definer set search_path = '' as $$
declare v_live public.lives;
begin
  update public.lives set status = 'live', started_at = now()
   where id = p_live_id and seller_id = auth.uid() and status = 'scheduled'
  returning * into v_live;                -- index unique : un seul live en cours par vendeur
  if not found then raise exception 'FORBIDDEN_OR_INVALID_STATE'; end if;
  return v_live;
end; $$;

create function public.end_live(p_live_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.lives where id = p_live_id and seller_id = auth.uid()) then
    raise exception 'FORBIDDEN';
  end if;
  perform private.end_live(p_live_id, false);
end; $$;

create function public.service_end_live(p_live_id uuid) returns void   -- webhook LiveKit (room_finished)
language sql security definer set search_path = '' as $$ select private.end_live(p_live_id, true); $$;

create function public.cancel_live(p_live_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.lives set status = 'cancelled'
   where id = p_live_id and seller_id = auth.uid() and status = 'scheduled';
  if not found then raise exception 'FORBIDDEN_OR_INVALID_STATE'; end if;
end; $$;

-- ---------- Droits d'exécution ----------
revoke execute on all functions in schema private from public, anon, authenticated;

revoke execute on function
  public.place_bid(uuid, integer), public.buy_now(uuid), public.pin_product(uuid, uuid),
  public.start_auction(uuid), public.close_auction(uuid), public.go_live(uuid),
  public.end_live(uuid), public.cancel_live(uuid), public.service_end_live(uuid), public.server_now()
  from public, anon, authenticated;

grant execute on function
  public.place_bid(uuid, integer), public.buy_now(uuid), public.pin_product(uuid, uuid),
  public.start_auction(uuid), public.go_live(uuid), public.end_live(uuid), public.cancel_live(uuid)
  to authenticated;
grant execute on function public.close_auction(uuid), public.server_now() to anon, authenticated;
grant execute on function public.service_end_live(uuid) to service_role;
