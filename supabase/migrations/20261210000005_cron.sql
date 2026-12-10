-- =====================================================================
-- 05_cron.sql — tâches planifiées (pg_cron + pg_net)
-- Prérequis : secrets Vault 'app_url' et 'cron_secret' (voir README, jamais versionnés)
-- =====================================================================
create extension if not exists pg_cron;
create extension if not exists pg_net;

-- Appel sécurisé des routes /api/cron/* de Next.js
create function private.call_app(p_path text) returns bigint
language sql security definer set search_path = '' as $$
  select net.http_post(
    url     := (select decrypted_secret from vault.decrypted_secrets where name = 'app_url') || p_path,
    body    := '{}'::jsonb,
    headers := jsonb_build_object(
                 'Content-Type', 'application/json',
                 'Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'cron_secret')),
    timeout_milliseconds := 10000);
$$;
revoke execute on function private.call_app(text) from public, anon, authenticated;

select cron.schedule('close-expired-auctions', '2 seconds',    $$select private.close_expired_auctions()$$);
select cron.schedule('end-stale-lives',        '*/5 * * * *',  $$select private.end_stale_lives()$$);
select cron.schedule('live-reminders',         '* * * * *',    $$select private.call_app('/api/cron/live-reminders')$$);
select cron.schedule('expire-carts',           '*/15 * * * *', $$select private.call_app('/api/cron/expire-carts')$$);
select cron.schedule('release-funds',          '0 * * * *',    $$select private.call_app('/api/cron/release-funds')$$);
select cron.schedule('purge-cron-history',     '0 3 * * *',
  $$delete from cron.job_run_details where end_time < now() - interval '1 day'$$);
