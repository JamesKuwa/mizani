-- Mizani — scanner device auth + scheduled jobs

-- Venue manager registers a gate device. Returns the device id (store it in the PWA).
create or replace function register_scanner_device(p_venue uuid, p_label text, p_device_hash text, p_pin text)
returns uuid language plpgsql security definer set search_path = public, extensions as $$
declare v_id uuid;
begin
  if not (is_venue_staff(p_venue) or is_admin()) then raise exception 'forbidden'; end if;
  if p_pin !~ '^\d{6}$' then raise exception 'pin_must_be_6_digits'; end if;
  insert into scanner_devices (venue_id, label, device_hash, pin_hash)
  values (p_venue, p_label, p_device_hash, crypt(p_pin, gen_salt('bf')))
  returning id into v_id;
  return v_id;
end $$;
grant execute on function register_scanner_device(uuid,text,text,text) to authenticated;

-- Edge Function (service role) checks a device + PIN; returns its venue id or null.
create or replace function verify_scanner(p_device uuid, p_pin text)
returns uuid language sql stable security definer set search_path = public, extensions as $$
  select venue_id from scanner_devices
  where id = p_device and active and pin_hash = crypt(p_pin, pin_hash)
$$;
revoke all on function verify_scanner(uuid,text) from public, anon, authenticated;

-- Hide pin hashes from staff reads
revoke select on scanner_devices from authenticated, anon;
grant select (id, venue_id, label, device_hash, active, created_at) on scanner_devices to authenticated;

-- ───────────── Scheduled jobs (run once in SQL editor after enabling pg_cron + pg_net) ─────────────
-- select cron.schedule('expire-holds', '* * * * *', $$select public.expire_holds()$$);
-- select cron.schedule('drop-release', '*/5 * * * *', $$
--   select net.http_post(
--     url := 'https://<project-ref>.supabase.co/functions/v1/drop-release',
--     headers := jsonb_build_object('Authorization', 'Bearer <CRON_SECRET>', 'Content-Type', 'application/json'),
--     body := '{}'::jsonb)
-- $$);
