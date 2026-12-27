-- Admin console (step 4, /admin).

-- Admin powers need a TOTP-verified (aal2) session, like venue staff.
create or replace function is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(auth.jwt()->>'aal', 'aal1') = 'aal2'
     and exists (select 1 from profiles where id = auth.uid() and role = 'admin')
$$;

-- Lets the console know a signed-in user is an admin before MFA (to show the TOTP step).
create or replace function am_i_admin_account() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and role = 'admin')
$$;
revoke all on function am_i_admin_account() from public, anon;
grant execute on function am_i_admin_account() to authenticated;

-- Link an existing account to a venue as manager or gate scanner.
create or replace function admin_add_venue_staff(p_venue uuid, p_email text, p_role user_role)
returns uuid language plpgsql security definer set search_path = public, auth as $$
declare v_user uuid;
begin
  if not is_admin() then raise exception 'forbidden'; end if;
  if p_role not in ('venue_manager','gate_scanner') then raise exception 'bad_role'; end if;
  select id into v_user from auth.users where lower(email) = lower(trim(p_email)) limit 1;
  if v_user is null then raise exception 'no_account'; end if;
  insert into venue_staff (venue_id, user_id, role) values (p_venue, v_user, p_role)
  on conflict (venue_id, user_id) do update set role = excluded.role;
  return v_user;
end $$;
revoke all on function admin_add_venue_staff(uuid, text, user_role) from public, anon;
grant execute on function admin_add_venue_staff(uuid, text, user_role) to authenticated;

-- Venue staff with emails, for the console.
create or replace function admin_venue_staff(p_venue uuid)
returns table (user_id uuid, email text, full_name text, role user_role)
language sql stable security definer set search_path = public, auth as $$
  select s.user_id, u.email::text, p.full_name, s.role
  from venue_staff s join auth.users u on u.id = s.user_id join profiles p on p.id = s.user_id
  where s.venue_id = p_venue and is_admin()
$$;
revoke all on function admin_venue_staff(uuid) from public, anon;
grant execute on function admin_venue_staff(uuid) to authenticated;

-- Decide a resident verification. The ID image is deleted by the console right after
-- (storage policy below); storage_path is cleared here.
create or replace function admin_review_resident(p_id uuid, p_approve boolean)
returns void language plpgsql security definer set search_path = public as $$
declare v resident_verifications%rowtype;
begin
  if not is_admin() then raise exception 'forbidden'; end if;
  select * into v from resident_verifications where id = p_id for update;
  if not found then raise exception 'not_found'; end if;
  update resident_verifications
     set status = case when p_approve then 'verified' else 'rejected' end::resident_status,
         reviewed_by = auth.uid(), reviewed_at = now(), storage_path = null
   where id = p_id;
  update profiles set resident_status = case when p_approve then 'verified' else 'rejected' end::resident_status
   where id = v.user_id;
end $$;
revoke all on function admin_review_resident(uuid, boolean) from public, anon;
grant execute on function admin_review_resident(uuid, boolean) to authenticated;

drop policy if exists "admin delete id docs" on storage.objects;
create policy "admin delete id docs" on storage.objects for delete to authenticated
  using (bucket_id = 'resident-docs' and is_admin());

-- Payout preview for a venue and period (Nairobi dates): redeemed bookings by visit date.
create or replace function admin_payout_preview(p_venue uuid, p_start date, p_end date)
returns table (bookings int, gross_kes bigint, commission_kes bigint, net_kes bigint)
language sql stable security definer set search_path = public as $$
  select count(*)::int, coalesce(sum(subtotal_kes),0)::bigint, coalesce(sum(commission_kes),0)::bigint,
         (coalesce(sum(subtotal_kes),0) - coalesce(sum(commission_kes),0))::bigint
  from bookings
  where is_admin() and venue_id = p_venue and status = 'redeemed' and visit_date between p_start and p_end
$$;
revoke all on function admin_payout_preview(uuid, date, date) from public, anon;
grant execute on function admin_payout_preview(uuid, date, date) to authenticated;
