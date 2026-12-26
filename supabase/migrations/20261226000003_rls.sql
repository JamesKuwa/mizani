-- Mizani — Row Level Security. Default deny; open only what each role needs.

alter table profiles               enable row level security;
alter table resident_verifications enable row level security;
alter table origin_cities          enable row level security;
alter table regions                enable row level security;
alter table venues                 enable row level security;
alter table venue_drive_times      enable row level security;
alter table venue_staff            enable row level security;
alter table scanner_devices        enable row level security;
alter table media                  enable row level security;
alter table passes                 enable row level security;
alter table pass_inventory         enable row level security;
alter table addons                 enable row level security;
alter table flash_drops            enable row level security;
alter table flash_drop_items       enable row level security;
alter table groups                 enable row level security;
alter table group_members          enable row level security;
alter table bookings               enable row level security;
alter table booking_addons         enable row level security;
alter table split_groups           enable row level security;
alter table split_contributors     enable row level security;
alter table payments               enable row level security;
alter table refunds                enable row level security;
alter table redemptions            enable row level security;
alter table payouts                enable row level security;
alter table fx_rates               enable row level security;

-- Public catalogue (anyone, incl. anon, can browse live venues)
create policy "read cities"   on origin_cities for select using (true);
create policy "read regions"  on regions       for select using (true);
create policy "read fx"       on fx_rates      for select using (true);
create policy "read live venues" on venues for select using (status = 'live' or is_venue_staff(id) or is_admin());
create policy "read drive times" on venue_drive_times for select using (true);
create policy "read media"    on media for select using (exists (select 1 from venues v where v.id = venue_id and (v.status = 'live' or is_venue_staff(v.id) or is_admin())));
create policy "read passes"   on passes for select using (active or is_venue_staff(venue_id) or is_admin());
create policy "read inventory" on pass_inventory for select using (true);
create policy "read addons"   on addons for select using (active or is_admin());
-- drops are invisible until release
create policy "read released drops" on flash_drops for select using (release_at <= now() or is_admin());
create policy "read released drop items" on flash_drop_items for select
  using (exists (select 1 from flash_drops d where d.id = drop_id and (d.release_at <= now() or is_admin()))
         or is_venue_staff((select venue_id from passes where id = pass_id)));

-- Venue staff manage their own venue
create policy "staff update venue" on venues for update using (is_venue_staff(id) or is_admin());
create policy "admin insert venue" on venues for insert with check (is_admin() or auth.uid() is not null);
create policy "staff manage passes" on passes for all using (is_venue_staff(venue_id) or is_admin()) with check (is_venue_staff(venue_id) or is_admin());
create policy "staff manage inventory" on pass_inventory for all
  using (is_venue_staff((select venue_id from passes where id = pass_id)) or is_admin())
  with check (is_venue_staff((select venue_id from passes where id = pass_id)) or is_admin());
create policy "staff manage media" on media for all using (is_venue_staff(venue_id) or is_admin()) with check (is_venue_staff(venue_id) or is_admin());
create policy "staff manage drive times" on venue_drive_times for all using (is_venue_staff(venue_id) or is_admin()) with check (is_venue_staff(venue_id) or is_admin());
create policy "staff read staff" on venue_staff for select using (user_id = auth.uid() or is_venue_staff(venue_id) or is_admin());
create policy "admin manage staff" on venue_staff for all using (is_admin()) with check (is_admin());
create policy "staff manage devices" on scanner_devices for all using (is_venue_staff(venue_id) or is_admin()) with check (is_venue_staff(venue_id) or is_admin());
create policy "admin manage drops" on flash_drops for all using (is_admin()) with check (is_admin());
create policy "staff propose drop items" on flash_drop_items for insert with check (is_venue_staff((select venue_id from passes where id = pass_id)) or is_admin());
create policy "admin manage addons" on addons for all using (is_admin()) with check (is_admin());
create policy "staff read payouts" on payouts for select using (is_venue_staff(venue_id) or is_admin());
create policy "staff read redemptions" on redemptions for select using (is_venue_staff((select venue_id from bookings where id = booking_id)) or is_admin());

-- Profiles
create policy "own profile read"   on profiles for select using (id = auth.uid() or is_admin());
create policy "own profile update" on profiles for update using (id = auth.uid()) with check (id = auth.uid());
-- users can't promote themselves: role/resident_status only change via service role or admin
create or replace function guard_profile_update() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if (new.role is distinct from old.role or new.resident_status is distinct from old.resident_status)
     and auth.uid() is not null and not is_admin() then
    raise exception 'forbidden_field_change';
  end if;
  return new;
end $$;
create trigger profiles_guard before update on profiles for each row execute function guard_profile_update();
create policy "own verification" on resident_verifications for select using (user_id = auth.uid() or is_admin());
create policy "submit verification" on resident_verifications for insert with check (user_id = auth.uid() and status = 'pending');
create policy "admin review verification" on resident_verifications for update using (is_admin());

-- Groups
create or replace function is_group_admin(g uuid) returns boolean language sql stable security definer set search_path = public as
$$ select exists (select 1 from group_members where group_id = g and user_id = auth.uid() and role in ('owner','treasurer'))
       or exists (select 1 from groups where id = g and created_by = auth.uid()) $$;
create policy "members read group" on groups for select using (is_group_member(id) or created_by = auth.uid() or is_admin());
create policy "create group" on groups for insert with check (created_by = auth.uid());
create policy "admins update group" on groups for update using (is_group_admin(id));
create policy "members read members" on group_members for select using (is_group_member(group_id) or is_admin());
create policy "admins add members" on group_members for insert with check (is_group_admin(group_id));
create policy "admins update members" on group_members for update using (is_group_admin(group_id));
create policy "admins remove members" on group_members for delete using (is_group_admin(group_id) or user_id = auth.uid());

-- Bookings (writes only through RPC functions)
create policy "own bookings" on bookings for select
  using (user_id = auth.uid() or (group_id is not null and is_group_member(group_id)) or is_venue_staff(venue_id) or is_admin());
create policy "own booking addons" on booking_addons for select
  using (exists (select 1 from bookings b where b.id = booking_id and (b.user_id = auth.uid() or is_admin())));
create policy "own split" on split_groups for select
  using (exists (select 1 from bookings b where b.id = booking_id and (b.user_id = auth.uid() or is_admin())));
create policy "own split contributors" on split_contributors for select
  using (user_id = auth.uid() or exists (select 1 from split_groups s join bookings b on b.id = s.booking_id
         where s.id = split_id and (b.user_id = auth.uid() or is_admin())));
create policy "own payments" on payments for select
  using (exists (select 1 from bookings b where b.id = booking_id and (b.user_id = auth.uid() or is_admin())));
create policy "admin refunds" on refunds for all using (is_admin()) with check (is_admin());
create policy "admin payouts" on payouts for all using (is_admin()) with check (is_admin());

-- Public split page reads through a security-definer function, never the tables directly.
create or replace function get_split_public(p_code text) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'share_code', s.share_code, 'deadline', s.deadline, 'target_kes', s.target_kes + b.fees_kes,
    'paid_kes', b.paid_kes, 'status', b.status, 'members_only', s.members_only,
    'venue', v.name, 'pass', p.title, 'visit_date', b.visit_date, 'guests', b.guests,
    'contributors', (select coalesce(jsonb_agg(jsonb_build_object(
        'id', c.id, 'name', coalesce(c.name, 'Friend'),
        'phone_masked', left(c.phone, 6) || '***' || right(c.phone, 2),
        'owe_kes', c.share_kes + c.fee_kes, 'paid_kes', c.paid_kes) order by c.name), '[]')
      from split_contributors c where c.split_id = s.id))
  from split_groups s join bookings b on b.id = s.booking_id
  join passes p on p.id = b.pass_id join venues v on v.id = b.venue_id
  where s.share_code = p_code
$$;
grant execute on function get_split_public(text) to anon, authenticated;

-- Feed: live venues with drive time from an origin and cheapest resident price.
create or replace view feed_venues with (security_invoker = true) as
select v.id, v.name, v.slug, v.region_slug, v.vibes, v.budget, v.road,
       v.signal_safaricom, v.signal_airtel,
       st_y(v.geo::geometry) as lat, st_x(v.geo::geometry) as lng,
       dt.origin_slug, dt.minutes as drive_minutes,
       (select min(price_resident_kes) from passes p where p.venue_id = v.id and p.active) as from_price_kes,
       (select r2_key from media m where m.venue_id = v.id and m.kind = 'reel' order by sort_order limit 1) as reel_key,
       (select r2_key from media m where m.venue_id = v.id and m.kind = 'thumbnail' order by sort_order limit 1) as thumb_key
from venues v join venue_drive_times dt on dt.venue_id = v.id
where v.status = 'live';
grant select on feed_venues to anon, authenticated;

-- Private storage bucket for resident ID images
insert into storage.buckets (id, name, public) values ('resident-docs','resident-docs', false) on conflict do nothing;
create policy "upload own id doc" on storage.objects for insert to authenticated
  with check (bucket_id = 'resident-docs' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "admin read id docs" on storage.objects for select to authenticated
  using (bucket_id = 'resident-docs' and is_admin());
