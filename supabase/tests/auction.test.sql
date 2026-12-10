-- =====================================================================
-- Tests d'intégration : enchères, panier groupé, RLS, chat, commandes.
-- Tout s'exécute dans une transaction annulée à la fin (aucune trace).
--
--   psql "postgresql://postgres:postgres@127.0.0.1:54322/postgres" \
--        -v ON_ERROR_STOP=1 -f supabase/tests/auction.test.sql
-- =====================================================================
\set ON_ERROR_STOP 1
\set seller '''aaaaaaaa-0000-4000-8000-000000000001'''
\set buyer1 '''bbbbbbbb-0000-4000-8000-000000000001'''
\set buyer2 '''bbbbbbbb-0000-4000-8000-000000000002'''

begin;
set local client_min_messages = notice;

-- ---------- Outils de test ----------
create schema tests;
grant usage on schema tests to anon, authenticated;

create function tests.login(p_uid uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_uid, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
end $$;

create function tests.login_anon() returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  perform set_config('role', 'anon', true);
end $$;

create function tests.ok(p_cond boolean, p_msg text) returns void language plpgsql as $$
begin
  if p_cond is distinct from true then raise exception 'ÉCHEC : %', p_msg; end if;
  raise notice 'ok - %', p_msg;
end $$;

create function tests.throws(p_sql text, p_expected text, p_msg text) returns void language plpgsql as $$
begin
  begin
    execute p_sql;
  exception when others then
    if position(p_expected in sqlerrm) = 0 then
      raise exception 'ÉCHEC : % (attendu « % », obtenu « % »)', p_msg, p_expected, sqlerrm;
    end if;
    raise notice 'ok - %', p_msg;
    return;
  end;
  raise exception 'ÉCHEC : % (aucune erreur levée)', p_msg;
end $$;

grant execute on all functions in schema tests to anon, authenticated;

-- ---------- Jeu de données ----------
insert into auth.users (id, email, raw_user_meta_data) values
  (:seller, 'lea.vintage@example.com', '{"full_name":"Léa Vintage"}'),
  (:buyer1, 'tom@example.com',         '{}'),
  (:buyer2, 'tom@example.org',         '{}');   -- même pseudo de base → suffixe

select tests.ok((select count(*) from public.profiles where id in (:seller, :buyer1, :buyer2)) = 3,
                'profils créés automatiquement à l''inscription');
select tests.ok((select count(*) from public.profiles_private where id in (:seller, :buyer1, :buyer2)) = 3,
                'profils privés créés');
select tests.ok((select username from public.profiles where id = :buyer2) ~ '^tom_[0-9]{4}$', 'pseudo unique suffixé');

update public.profiles set is_seller = true where id = :seller;
update public.profiles_private set has_payment_method = true where id in (:buyer1, :buyer2);

-- ---------- Création du live ----------
select tests.login(:buyer1);
select tests.throws($$insert into public.lives (seller_id, title) values (auth.uid(), 'Mon live')$$,
                    'row-level security', 'un non-vendeur ne peut pas créer de live');

select tests.login(:seller);
insert into public.lives (seller_id, title, category, dominant_size)
values (:seller, 'Friperie du dimanche', 'vintage', 'top:L')
returning id as live_id \gset

insert into public.products (live_id, seller_id, title, brand, size_tag, condition, sale_mode, start_price_cents, position)
values (:'live_id', :seller, 'Veste Carhartt', 'Carhartt', 'top:L', 'tres_bon_etat', 'auction', 2500, 1),
       (:'live_id', :seller, 'Jean 501', 'Levi''s', 'bottom:40', 'bon_etat', 'fixed', 3000, 2),
       (:'live_id', :seller, 'Pull secret', null, 'top:M', 'satisfaisant', 'fixed', 1500, 3);

select id as auction_id from public.products where title = 'Veste Carhartt' \gset
select id as fixed_id   from public.products where title = 'Jean 501' \gset

select tests.ok((select size_tags @> array['top:L','bottom:40','top:M'] from public.lives where id = :'live_id'),
                'tailles du live alimentées automatiquement');
select tests.throws($$update public.products set status = 'sold' where title = 'Jean 501'$$,
                    'permission denied', 'le vendeur ne peut pas forcer le statut d''un article');

reset role;
select tests.login_anon();
select tests.ok((select count(*) from public.products where live_id = :'live_id') = 0,
                'anonyme : brouillons invisibles');

-- ---------- Démarrage, épinglage, chrono ----------
reset role;
select tests.login(:seller);
select tests.throws(format('select public.start_auction(%L)', :'auction_id'), 'LIVE_NOT_RUNNING',
                    'pas de chrono avant le passage en direct');
select public.go_live(:'live_id');
select tests.throws(format('select public.start_auction(%L)', :'auction_id'), 'PRODUCT_NOT_PINNED',
                    'chrono refusé si l''article n''est pas épinglé');
select public.pin_product(:'live_id', :'auction_id');
select public.start_auction(:'auction_id');
select tests.ok((select auction_ends_at > clock_timestamp() + interval '25 seconds'
                 from public.products where id = :'auction_id'), 'chrono de 30 s lancé');

reset role;
select tests.login_anon();
select tests.ok((select count(*) from public.products where live_id = :'live_id') = 1,
                'anonyme : seul l''article épinglé est visible');

-- ---------- Garde-fous RLS acheteur ----------
reset role;
select tests.login(:buyer1);
select tests.throws(format($$insert into public.bids (product_id, live_id, bidder_id, bidder_username, amount_cents)
                              values (%L, %L, auth.uid(), 'tom', 99999)$$, :'auction_id', :'live_id'),
                    'permission denied', 'insertion directe dans bids interdite');
select tests.throws($$update public.profiles_private set stripe_account_id = 'acct_pirate' where id = auth.uid()$$,
                    'permission denied', 'impossible de modifier ses champs Stripe');
select tests.throws($$update public.profiles set is_seller = true where id = auth.uid()$$,
                    'permission denied', 'impossible de s''auto-déclarer vendeur');

-- ---------- Enchères ----------
select public.place_bid(:'auction_id', 2500);
select tests.ok((select current_winner_id = auth.uid() and current_price_cents = 2500
                 from public.products where id = :'auction_id'), 'première offre au prix de départ');
select tests.throws(format('select public.place_bid(%L, 2700)', :'auction_id'), 'ALREADY_HIGHEST_BIDDER',
                    'on ne surenchérit pas sur soi-même');

reset role;
select tests.login(:buyer2);
select tests.throws(format('select public.place_bid(%L, 2500)', :'auction_id'), 'BID_TOO_LOW',
                    'offre trop basse refusée (course au même montant)');
select public.place_bid(:'auction_id', 2700);

reset role;
select tests.login(:seller);
select tests.throws(format('select public.place_bid(%L, 5000)', :'auction_id'), 'SELLER_CANNOT_BID',
                    'le vendeur ne peut pas enchérir');
select tests.throws(format('select public.pin_product(%L, %L)', :'live_id', :'fixed_id'), 'AUCTION_IN_PROGRESS',
                    'pas de changement d''article pendant une enchère');

-- Anti-sniping : offre à moins de 5 s de la fin → +5 s
reset role;
update public.products set auction_ends_at = clock_timestamp() + interval '2 seconds' where id = :'auction_id';
select auction_ends_at as ends_before from public.products where id = :'auction_id' \gset
select tests.login(:buyer1);
select public.place_bid(:'auction_id', 2900);
reset role;
select tests.ok((select auction_ends_at = :'ends_before'::timestamptz + interval '5 seconds'
                 from public.products where id = :'auction_id'), 'anti-sniping : chrono prolongé de 5 s');

-- Carte obligatoire
update public.profiles_private set has_payment_method = false where id = :buyer2;
select tests.login(:buyer2);
select tests.throws(format('select public.place_bid(%L, 3100)', :'auction_id'), 'PAYMENT_METHOD_REQUIRED',
                    'carte enregistrée obligatoire pour enchérir');

-- ---------- Chat ----------
reset role;
select tests.login(:buyer1);
insert into public.chat_messages (live_id, body) values (:'live_id', '  Elle taille grand ?  ');
select tests.ok((select username is not null and body = 'Elle taille grand ?'
                 from public.chat_messages where live_id = :'live_id' and kind = 'message'),
                'message dénormalisé et nettoyé');
select tests.throws(format($$insert into public.chat_messages (live_id, body) values (%L, 'spam')$$, :'live_id'),
                    'RATE_LIMITED', 'anti-flood : 1 message par seconde');
select tests.throws(format($$insert into public.chat_messages (live_id, body, kind) values (%L, 'faux', 'system')$$, :'live_id'),
                    'permission denied', 'impossible de forger un message système');
reset role;
select tests.login_anon();
select tests.throws(format($$insert into public.chat_messages (live_id, body) values (%L, 'coucou')$$, :'live_id'),
                    'permission denied', 'un anonyme ne peut pas écrire dans le chat');

-- ---------- Clôture ----------
reset role;
update public.products set auction_ends_at = clock_timestamp() - interval '1 second' where id = :'auction_id';
select tests.login_anon();
select public.close_auction(:'auction_id');           -- appelable par tous, idempotente
select public.close_auction(:'auction_id');
reset role;
select tests.ok((select status = 'sold' and buyer_id = :buyer1 and sold_price_cents = 2900
                 from public.products where id = :'auction_id'), 'adjugé au plus offrant');
select tests.ok((select count(*) = 1 from public.chat_messages
                 where live_id = :'live_id' and kind = 'system' and body like '🔨 Adjugé%29 €%'),
                'message système « Adjugé » publié une seule fois');

-- ---------- Panier groupé ----------
select tests.login(:seller);
select public.pin_product(:'live_id', :'fixed_id');
reset role;
select tests.login(:buyer1);
select public.buy_now(:'fixed_id') as order_id \gset
select tests.throws(format('select public.buy_now(%L)', :'fixed_id'), 'PRODUCT_NOT_AVAILABLE',
                    'un article vendu ne se rachète pas');
select tests.ok((select count(*) = 1 from public.orders where buyer_id = auth.uid()), 'une seule commande pour le live');
select tests.ok((select item_count = 2 and items_total_cents = 5900 and platform_fee_cents = 472
                        and seller_payout_cents = 5428 and status = 'cart'
                 from public.orders where id = :'order_id'), 'panier : 2 articles, commission 8 % calculée');
select tests.ok((select count(*) = 2 from public.order_items where order_id = :'order_id'), 'lignes de commande visibles par l''acheteur');

reset role;
select tests.login(:buyer2);
select tests.ok((select count(*) = 0 from public.orders), 'un autre acheteur ne voit pas la commande');

-- ---------- Fin du live ----------
reset role;
select tests.login(:seller);
select tests.ok((select count(*) = 1 from public.orders), 'le vendeur voit la commande');
select public.end_live(:'live_id');
reset role;
select tests.ok((select status = 'ended' and pinned_product_id is null from public.lives where id = :'live_id'),
                'live terminé');
select tests.ok((select payment_due_at > now() from public.orders where id = :'order_id'),
                'paiement groupé ouvert pour 24 h');
select tests.ok((select status = 'draft' from public.products where title = 'Pull secret'),
                'les brouillons restent des brouillons');

-- ---------- Diffusion temps réel ----------
select tests.ok((select count(*) > 0 from realtime.messages where topic = 'live:' || :'live_id'),
                'événements diffusés sur live:<id>');
select tests.ok((select count(*) = 0 from realtime.messages
                 where topic = 'live:' || :'live_id' and payload::text like '%Pull secret%'),
                'les brouillons non montrés ne sont jamais diffusés');
select tests.ok((select count(*) > 0 from realtime.messages where topic = 'user:' || :buyer1),
                'panier diffusé sur le canal privé de l''acheteur');

-- ---------- Machine à états des commandes ----------
update public.orders set status = 'paid' where id = :'order_id';
select tests.ok((select paid_at is not null from public.orders where id = :'order_id'), 'passage en « Payé » horodaté');
select tests.throws(format($$update public.orders set status = 'funds_released' where id = %L$$, :'order_id'),
                    'INVALID_ORDER_TRANSITION', 'impossible de débloquer les fonds avant réception');
update public.orders set status = 'shipped' where id = :'order_id';
update public.orders set status = 'delivered' where id = :'order_id';
select tests.ok((select auto_release_at > now() + interval '47 hours' from public.orders where id = :'order_id'),
                'déblocage automatique planifié à 48 h après livraison');

\echo 'Tous les tests sont passés ✅'
rollback;
