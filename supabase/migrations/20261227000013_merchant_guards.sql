-- Merchant portal guards (step 4).
-- 1) Venue staff powers need a second factor: the session must be aal2 (TOTP verified).
--    is_venue_staff() backs every staff RLS policy and register_scanner_device().
create or replace function is_venue_staff(v uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(auth.jwt()->>'aal', 'aal1') = 'aal2'
     and exists (select 1 from venue_staff where venue_id = v and user_id = auth.uid())
$$;

-- Staff rows for the signed-in user, readable before MFA so the portal can list venues.
create or replace function my_staff_venues()
returns table (venue_id uuid, role user_role, name text, status venue_status)
language sql stable security definer set search_path = public as $$
  select s.venue_id, s.role, v.name, v.status
  from venue_staff s join venues v on v.id = s.venue_id
  where s.user_id = auth.uid()
  order by v.name
$$;
revoke all on function my_staff_venues() from public, anon;
grant execute on function my_staff_venues() to authenticated;

-- 2) Staff edit their venue's details but not what Mizani controls: going live
--    (only after signing), commission, slug or region. Admins and server-side
--    jobs (no auth.uid(), e.g. migrations and service role) are not limited.
create or replace function venues_staff_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or is_admin() then return new; end if;
  if new.status is distinct from old.status
     or new.commission_bps is distinct from old.commission_bps
     or new.slug is distinct from old.slug
     or new.region_slug is distinct from old.region_slug then
    raise exception 'admin_only_field';
  end if;
  return new;
end $$;
drop trigger if exists venues_staff_guard on venues;
create trigger venues_staff_guard before update on venues
  for each row execute function venues_staff_guard();

-- 3) Inventory: staff set capacity only. held/sold move only through the booking
--    functions (security definer), so nobody can wipe holds or oversell by hand.
revoke insert, update on pass_inventory from authenticated, anon;
grant insert (pass_id, visit_date, capacity) on pass_inventory to authenticated;
grant update (capacity) on pass_inventory to authenticated;
