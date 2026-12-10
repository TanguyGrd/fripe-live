-- =====================================================================
-- seed.sql — données de démonstration (exécuté par `supabase db reset`)
-- Comptes (mot de passe : fripelive) :
--   lea@fripe.test (vendeuse vintage)   nico@fripe.test (vendeur streetwear)
--   claire@fripe.test (vendeuse luxe)   acheteur@fripe.test (acheteur, carte « démo » enregistrée)
-- =====================================================================

-- ---------- Utilisateurs (auth) ----------
with u(id, email, full_name) as (values
  ('11111111-1111-4111-8111-111111111111'::uuid, 'lea@fripe.test',      'Léa Vintage'),
  ('22222222-2222-4222-8222-222222222222'::uuid, 'nico@fripe.test',     'Nico Street'),
  ('33333333-3333-4333-8333-333333333333'::uuid, 'claire@fripe.test',   'Maison Claire'),
  ('44444444-4444-4444-8444-444444444444'::uuid, 'acheteur@fripe.test', 'Camille Acheteuse')
)
insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
                        raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
                        confirmation_token, email_change, email_change_token_new, recovery_token)
select '00000000-0000-0000-0000-000000000000', id, 'authenticated', 'authenticated', email,
       extensions.crypt('fripelive', extensions.gen_salt('bf')), now(),
       '{"provider":"email","providers":["email"]}',
       jsonb_build_object('full_name', full_name, 'username', split_part(email, '@', 1)),
       now(), now(), '', '', '', ''
from u;

insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
select gen_random_uuid(), id, id::text, jsonb_build_object('sub', id::text, 'email', email, 'email_verified', true),
       'email', now(), now(), now()
from auth.users where email like '%@fripe.test';

-- ---------- Profils ----------
update public.profiles set is_seller = true, bio = 'Pièces vintage chinées à Lyon 🧥'  where username = 'lea';
update public.profiles set is_seller = true, bio = 'Streetwear & sneakers, drops chaque jeudi' where username = 'nico';
update public.profiles set is_seller = true, bio = 'Luxe authentifié, état irréprochable ✨' where username = 'claire';
update public.profiles_private set has_payment_method = true, fav_sizes = array['top:M','bottom:38','shoes:39'],
  default_relay_point = '{"provider":"mock","id":"FR-69002-01","name":"Tabac Presse Bellecour","address":"12 place Bellecour","postal_code":"69002","city":"Lyon","country":"FR"}'
where id = '44444444-4444-4444-8444-444444444444';

-- ---------- Lives ----------
insert into public.lives (id, seller_id, title, description, category, dominant_size, status, scheduled_at, started_at, viewer_count)
values
  ('aaaa0001-0000-4000-8000-000000000001', '11111111-1111-4111-8111-111111111111',
   'Vestes workwear & vintage 90s', 'Carhartt, Levi''s, Patagonia… tout part à petits prix !',
   'vintage', 'top:L', 'live', now() - interval '20 minutes', now() - interval '20 minutes', 128),
  ('aaaa0002-0000-4000-8000-000000000002', '22222222-2222-4222-8222-222222222222',
   'Drop sneakers du jeudi 👟', 'Nike, New Balance, Salomon — pointures 39 à 45',
   'streetwear', 'shoes:42', 'live', now() - interval '5 minutes', now() - interval '5 minutes', 342),
  ('aaaa0003-0000-4000-8000-000000000003', '33333333-3333-4333-8333-333333333333',
   'Sacs & accessoires de créateurs', 'Pièces authentifiées, certificats fournis',
   'luxe', 'accessory:TU', 'scheduled', now() + interval '3 hours', null, 0),
  ('aaaa0004-0000-4000-8000-000000000004', '11111111-1111-4111-8111-111111111111',
   'Spécial jeans taille haute', 'Du 34 au 44, coupes mom et droites',
   'vintage', 'bottom:38', 'scheduled', now() + interval '1 day', null, 0);

update public.lives set size_tags = array['bottom:34','bottom:36','bottom:38','bottom:40','bottom:42','bottom:44']
 where id = 'aaaa0004-0000-4000-8000-000000000004';

-- ---------- Articles ----------
insert into public.products (id, live_id, seller_id, title, brand, size_tag, condition, sale_mode, start_price_cents, position)
values
  ('bbbb0001-0000-4000-8000-000000000001', 'aaaa0001-0000-4000-8000-000000000001', '11111111-1111-4111-8111-111111111111',
   'Veste Detroit', 'Carhartt', 'top:L', 'tres_bon_etat', 'auction', 2500, 1),
  ('bbbb0002-0000-4000-8000-000000000002', 'aaaa0001-0000-4000-8000-000000000001', '11111111-1111-4111-8111-111111111111',
   'Jean 501 brut', 'Levi''s', 'bottom:40', 'bon_etat', 'fixed', 3000, 2),
  ('bbbb0003-0000-4000-8000-000000000003', 'aaaa0001-0000-4000-8000-000000000001', '11111111-1111-4111-8111-111111111111',
   'Polaire Synchilla', 'Patagonia', 'top:M', 'tres_bon_etat', 'auction', 1800, 3),
  ('bbbb0004-0000-4000-8000-000000000004', 'aaaa0002-0000-4000-8000-000000000002', '22222222-2222-4222-8222-222222222222',
   'Air Max 90', 'Nike', 'shoes:42', 'bon_etat', 'fixed', 5500, 1),
  ('bbbb0005-0000-4000-8000-000000000005', 'aaaa0002-0000-4000-8000-000000000002', '22222222-2222-4222-8222-222222222222',
   '990v5 grises', 'New Balance', 'shoes:43', 'tres_bon_etat', 'auction', 6000, 2),
  ('bbbb0006-0000-4000-8000-000000000006', 'aaaa0003-0000-4000-8000-000000000003', '33333333-3333-4333-8333-333333333333',
   'Sac Le Pliage', 'Longchamp', 'accessory:TU', 'neuf_sans_etiquette', 'auction', 4000, 1);

-- Article épinglé sur chaque live en cours (prix fixe : achetable immédiatement)
update public.products set status = 'active', pinned_at = now(), current_price_cents = start_price_cents
 where id in ('bbbb0002-0000-4000-8000-000000000002', 'bbbb0004-0000-4000-8000-000000000004');
update public.lives set pinned_product_id = 'bbbb0002-0000-4000-8000-000000000002'
 where id = 'aaaa0001-0000-4000-8000-000000000001';
update public.lives set pinned_product_id = 'bbbb0004-0000-4000-8000-000000000004'
 where id = 'aaaa0002-0000-4000-8000-000000000002';

-- ---------- Chat ----------
insert into public.chat_messages (live_id, user_id, username, kind, body) values
  ('aaaa0001-0000-4000-8000-000000000001', null, null, 'system', '👋 Bienvenue dans le live de @lea !'),
  ('aaaa0001-0000-4000-8000-000000000001', '44444444-4444-4444-8444-444444444444', 'acheteur', 'message', 'Elle taille comment la veste ?'),
  ('aaaa0002-0000-4000-8000-000000000002', null, null, 'system', '👋 Bienvenue dans le live de @nico !');

-- ---------- Rappels ----------
insert into public.live_reminders (user_id, live_id) values
  ('44444444-4444-4444-8444-444444444444', 'aaaa0003-0000-4000-8000-000000000003');
