-- Release expired holds every minute (pg_cron ships with Supabase).
create extension if not exists pg_cron;
select cron.schedule('expire-holds', '* * * * *', $$select public.expire_holds()$$);
