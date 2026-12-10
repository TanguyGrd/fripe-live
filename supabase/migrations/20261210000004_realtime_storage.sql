-- =====================================================================
-- 04_realtime_storage.sql — canaux Realtime privés + Storage
-- =====================================================================

-- Realtime : seuls les triggers SQL émettent sur « live:* » ; les clients ne font qu'écouter.
create policy rt_read_live_topics on realtime.messages for select to anon, authenticated
  using (realtime.topic() like 'live:%' and realtime.messages.extension in ('broadcast','presence'));
create policy rt_presence_live_topics on realtime.messages for insert to authenticated
  with check (realtime.topic() like 'live:%' and realtime.messages.extension = 'presence');
create policy rt_read_own_user_topic on realtime.messages for select to authenticated
  using (realtime.topic() = 'user:' || (select auth.uid())::text);

-- Storage : buckets publics en lecture, écriture dans son propre dossier « <uid>/… »
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('avatars',        'avatars',        true, 2097152, array['image/jpeg','image/png','image/webp']),
  ('live-covers',    'live-covers',    true, 5242880, array['image/jpeg','image/png','image/webp']),
  ('product-photos', 'product-photos', true, 5242880, array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;

create policy storage_own_read on storage.objects for select to authenticated
  using (bucket_id in ('avatars','live-covers','product-photos')
         and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy storage_own_insert on storage.objects for insert to authenticated
  with check (bucket_id in ('avatars','live-covers','product-photos')
              and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy storage_own_update on storage.objects for update to authenticated
  using (bucket_id in ('avatars','live-covers','product-photos')
         and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy storage_own_delete on storage.objects for delete to authenticated
  using (bucket_id in ('avatars','live-covers','product-photos')
         and (storage.foldername(name))[1] = (select auth.uid())::text);
