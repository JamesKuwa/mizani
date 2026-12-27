-- Audio packs: offline audio guides delivered into the Trip Wallet.
-- An audio pack is an `addons` row with kind = 'audio_guide' and r2_key = a zip in R2
-- (format: docs/AUDIO_PACKS.md). Only real recorded audio is ever uploaded.
--
-- Entitlement (no in-app digital purchase):
--   * bought: the add-on is on one of the traveller's confirmed bookings (booking_addons,
--     added at web checkout through create_booking p_addons), or
--   * bundled: price_kes = 0 and the add-on belongs to the booking's venue, or to the
--     venue's region when venue_id is null.
-- Bookings count for the owner and for members of the booking's group.

create or replace function my_audio_packs()
returns table (addon_id uuid, booking_id uuid, title text, r2_key text, venue_id uuid, visit_date date, bundled boolean)
language sql stable security definer set search_path = public as $$
  with mine as (
    select b.* from bookings b
    where b.status = 'confirmed'
      and (b.user_id = auth.uid()
           or (b.group_id is not null and exists (
                 select 1 from group_members gm where gm.group_id = b.group_id and gm.user_id = auth.uid())))
  )
  select distinct on (a.id, m.id)
         a.id, m.id, a.title, a.r2_key, m.venue_id, m.visit_date,
         not exists (select 1 from booking_addons ba where ba.booking_id = m.id and ba.addon_id = a.id)
  from mine m
  join venues v on v.id = m.venue_id
  join addons a on a.kind = 'audio_guide' and a.active and a.r2_key is not null
  where exists (select 1 from booking_addons ba where ba.booking_id = m.id and ba.addon_id = a.id)
     or (a.price_kes = 0 and (a.venue_id = m.venue_id
                              or (a.venue_id is null and a.region_slug = v.region_slug)))
  order by a.id, m.id;
$$;

revoke all on function my_audio_packs() from public, anon;
grant execute on function my_audio_packs() to authenticated;
