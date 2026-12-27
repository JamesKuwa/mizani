-- Corporate & chama portal (step 4, /corporate).

-- KRA PIN format: letter, 9 digits, letter (e.g. P051234567X). Stored upper-case.
alter table groups add constraint groups_kra_pin_format
  check (kra_pin is null or kra_pin ~ '^[A-Z][0-9]{9}[A-Z]$');

-- The group's creator is its owner from the start (so is_group_member works for them).
create or replace function groups_add_owner() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into group_members (group_id, user_id, role) values (new.id, new.created_by, 'owner')
  on conflict do nothing;
  return new;
end $$;
drop trigger if exists groups_add_owner on groups;
create trigger groups_add_owner after insert on groups for each row execute function groups_add_owner();

-- Owners/treasurers add an existing Mizani account by email. People without an account
-- are told to sign up first; no placeholder accounts are created.
create or replace function add_group_member_by_email(p_group uuid, p_email text, p_role group_role default 'member')
returns uuid language plpgsql security definer set search_path = public, auth as $$
declare v_user uuid;
begin
  if not is_group_admin(p_group) then raise exception 'forbidden'; end if;
  if p_role = 'owner' then raise exception 'one_owner_only'; end if;
  select id into v_user from auth.users where lower(email) = lower(trim(p_email)) limit 1;
  if v_user is null then raise exception 'no_account'; end if;
  insert into group_members (group_id, user_id, role) values (p_group, v_user, p_role)
  on conflict (group_id, user_id) do update set role = excluded.role;
  return v_user;
end $$;
revoke all on function add_group_member_by_email(uuid, text, group_role) from public, anon;
grant execute on function add_group_member_by_email(uuid, text, group_role) to authenticated;

-- Members with names and emails, for the group's own admins and members.
create or replace function group_roster(p_group uuid)
returns table (user_id uuid, full_name text, email text, role group_role)
language sql stable security definer set search_path = public, auth as $$
  select gm.user_id, p.full_name, u.email::text, gm.role
  from group_members gm
  join profiles p on p.id = gm.user_id
  join auth.users u on u.id = gm.user_id
  where gm.group_id = p_group and is_group_member(p_group)
  order by gm.role, p.full_name
$$;
revoke all on function group_roster(uuid) from public, anon;
grant execute on function group_roster(uuid) to authenticated;

-- Invoice data for a group booking: group admins only. Amounts in KES cents.
create or replace function group_invoice(p_booking uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'booking_id', b.id, 'short_code', b.short_code, 'status', b.status,
    'created_at', b.created_at, 'visit_date', b.visit_date, 'guests', b.guests, 'quantity', b.quantity,
    'tier', b.tier, 'mode', b.mode,
    'subtotal_kes', b.subtotal_kes, 'addons_kes', b.addons_kes, 'fees_kes', b.fees_kes,
    'total_kes', b.total_kes, 'paid_kes', b.paid_kes,
    'group', jsonb_build_object('name', g.name, 'type', g.type, 'kra_pin', g.kra_pin),
    'venue', v.name, 'pass', p.title,
    'addons', (select coalesce(jsonb_agg(jsonb_build_object('title', a.title, 'price_kes', ba.price_kes)), '[]')
               from booking_addons ba join addons a on a.id = ba.addon_id where ba.booking_id = b.id),
    'payments', (select coalesce(jsonb_agg(jsonb_build_object('receipt', pm.mpesa_receipt, 'amount_kes', pm.amount_kes,
                                                              'paid_at', pm.updated_at) order by pm.updated_at), '[]')
                 from payments pm where pm.booking_id = b.id and pm.status = 'success')
  )
  from bookings b
  join groups g on g.id = b.group_id
  join venues v on v.id = b.venue_id
  join passes p on p.id = b.pass_id
  where b.id = p_booking and is_group_admin(b.group_id)
$$;
revoke all on function group_invoice(uuid) from public, anon;
grant execute on function group_invoice(uuid) to authenticated;
