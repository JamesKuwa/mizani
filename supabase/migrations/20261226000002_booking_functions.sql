-- Mizani — atomic booking, payment, split-pay and redemption functions (no Redis).

-- Price one pass for a tier in KES cents, applying an optional flash-drop discount.
create or replace function price_pass_kes(p_pass uuid, p_tier price_tier, p_discount_bps int default 0)
returns bigint language plpgsql stable as $$
declare
  v_pass passes%rowtype;
  v_rate numeric;
  v_base bigint;
begin
  select * into v_pass from passes where id = p_pass;
  if not found then raise exception 'pass_not_found'; end if;
  if p_tier = 'resident' then
    v_base := v_pass.price_resident_kes;
  else
    if v_pass.price_nonres_usd is null then raise exception 'residents_only'; end if;
    select usd_kes into v_rate from fx_rates order by day desc limit 1;
    if v_rate is null then raise exception 'fx_rate_missing'; end if;
    v_base := round(v_pass.price_nonres_usd * v_rate);
  end if;
  return v_base - (v_base * coalesce(p_discount_bps,0) / 10000);
end $$;

-- Hold inventory and create a booking. Locks the inventory row so concurrent
-- Thursday-Drop buyers can never oversell.
create or replace function create_booking(
  p_pass        uuid,
  p_visit_date  date,
  p_guests      int,
  p_quantity    int,
  p_tier        price_tier,
  p_mode        payment_mode default 'solo',
  p_drop        uuid default null,
  p_addons      uuid[] default '{}',
  p_group       uuid default null,
  p_holder_name text default null
) returns bookings language plpgsql security definer set search_path = public as $$
declare
  v_uid       uuid := auth.uid();
  v_pass      passes%rowtype;
  v_inv       pass_inventory%rowtype;
  v_item      flash_drop_items%rowtype;
  v_discount  int := 0;
  v_unit      bigint;
  v_subtotal  bigint;
  v_addons    bigint := 0;
  v_hold      interval;
  v_booking   bookings%rowtype;
  v_resident  resident_status;
begin
  if v_uid is null then raise exception 'not_authenticated'; end if;
  if p_quantity < 1 then raise exception 'bad_quantity'; end if;

  select * into v_pass from passes where id = p_pass and active;
  if not found then raise exception 'pass_not_found'; end if;
  if p_guests < v_pass.min_guests or p_guests > v_pass.max_guests * p_quantity then raise exception 'bad_guest_count'; end if;
  if p_mode in ('split','chama','corporate') and not v_pass.group_eligible then raise exception 'not_group_eligible'; end if;
  if p_mode in ('chama','corporate') and (p_group is null or not is_group_member(p_group)) then raise exception 'not_group_member'; end if;
  if p_visit_date < (now() at time zone 'Africa/Nairobi')::date then raise exception 'date_in_past'; end if;

  -- resident tier: soft check now (payer phone must be +254, enforced in STK function); badge optional
  if p_tier = 'resident' then
    select resident_status into v_resident from profiles where id = v_uid;
    if v_resident = 'rejected' then raise exception 'resident_rejected'; end if;
  end if;

  -- flash drop
  if p_drop is not null then
    select * into v_item from flash_drop_items
      where drop_id = p_drop and pass_id = p_pass and visit_date = p_visit_date
      for update;
    if not found then raise exception 'drop_item_not_found'; end if;
    if not exists (select 1 from flash_drops where id = p_drop and now() between release_at and ends_at) then
      raise exception 'drop_not_live';
    end if;
    if v_item.claimed + p_quantity > v_item.quantity then raise exception 'sold_out'; end if;
    update flash_drop_items set claimed = claimed + p_quantity
      where drop_id = p_drop and pass_id = p_pass and visit_date = p_visit_date;
    v_discount := v_item.discount_bps;
  end if;

  -- inventory lock
  select * into v_inv from pass_inventory where pass_id = p_pass and visit_date = p_visit_date for update;
  if not found then raise exception 'no_inventory_for_date'; end if;
  if v_inv.held + v_inv.sold + p_quantity > v_inv.capacity then raise exception 'sold_out'; end if;
  update pass_inventory set held = held + p_quantity where pass_id = p_pass and visit_date = p_visit_date;

  v_unit := price_pass_kes(p_pass, p_tier, v_discount);
  v_subtotal := v_unit * p_quantity;

  if array_length(p_addons,1) > 0 then
    select coalesce(sum(price_kes),0) into v_addons from addons where id = any(p_addons) and active;
  end if;

  v_hold := case when p_mode = 'solo' then interval '10 minutes' else interval '6 hours' end;

  insert into bookings (user_id, group_id, pass_id, venue_id, visit_date, guests, quantity, tier, mode, status,
                        drop_id, subtotal_kes, addons_kes, total_kes, holder_name, hold_expires_at, commission_kes)
  values (v_uid, p_group, p_pass, v_pass.venue_id, p_visit_date, p_guests, p_quantity, p_tier, p_mode,
          case when p_mode = 'split' then 'collecting'::booking_status else 'held'::booking_status end,
          p_drop, v_subtotal, v_addons, v_subtotal + v_addons, p_holder_name, now() + v_hold,
          (v_subtotal * (select commission_bps from venues where id = v_pass.venue_id) / 10000))
  returning * into v_booking;

  if array_length(p_addons,1) > 0 then
    insert into booking_addons (booking_id, addon_id, price_kes)
      select v_booking.id, id, price_kes from addons where id = any(p_addons) and active;
  end if;

  return v_booking;
end $$;

-- Open a split-pay collection on a booking. Shares: [{phone, name, share_kes}] or equal split by count.
create or replace function open_split(
  p_booking uuid, p_shares jsonb, p_hours int default 6, p_members_only boolean default false
) returns split_groups language plpgsql security definer set search_path = public as $$
declare
  v_b bookings%rowtype;
  v_s split_groups%rowtype;
  v_sum bigint;
  v_fee_bps int := 500;
  r jsonb;
begin
  select * into v_b from bookings where id = p_booking for update;
  if v_b.user_id <> auth.uid() then raise exception 'not_owner'; end if;
  if v_b.status not in ('held','collecting') then raise exception 'bad_status'; end if;
  if p_hours < 1 or p_hours > 24 then raise exception 'bad_deadline'; end if;

  select coalesce(sum((x->>'share_kes')::bigint),0) into v_sum from jsonb_array_elements(p_shares) x;
  if v_sum <> v_b.total_kes then raise exception 'shares_must_equal_total'; end if;

  update bookings set mode = case when mode = 'chama' then 'chama'::payment_mode else 'split'::payment_mode end,
                      status = 'collecting',
                      fees_kes = (v_b.total_kes * v_fee_bps / 10000),
                      hold_expires_at = now() + make_interval(hours => p_hours)
   where id = p_booking;

  insert into split_groups (booking_id, target_kes, fee_bps, members_only, deadline)
  values (p_booking, v_b.total_kes, v_fee_bps, p_members_only, now() + make_interval(hours => p_hours))
  returning * into v_s;

  for r in select * from jsonb_array_elements(p_shares) loop
    insert into split_contributors (split_id, phone, name, share_kes, fee_kes)
    values (v_s.id, r->>'phone', r->>'name', (r->>'share_kes')::bigint,
            ((r->>'share_kes')::bigint * v_fee_bps / 10000));
  end loop;

  return v_s;
end $$;

-- Called by the Daraja callback Edge Function (service role) after a successful payment.
create or replace function apply_payment_success(
  p_checkout_request_id text, p_receipt text, p_amount_kes bigint, p_raw jsonb
) returns bookings language plpgsql security definer set search_path = public as $$
declare
  v_p payments%rowtype;
  v_b bookings%rowtype;
  v_target bigint;
begin
  select * into v_p from payments where checkout_request_id = p_checkout_request_id for update;
  if not found then raise exception 'payment_not_found'; end if;
  if v_p.status = 'success' then  -- idempotent replay
    select * into v_b from bookings where id = v_p.booking_id; return v_b;
  end if;

  update payments set status = 'success', mpesa_receipt = p_receipt, raw_callback = p_raw,
                      result_code = 0, updated_at = now()
   where id = v_p.id;

  if v_p.contributor_id is not null then
    update split_contributors set paid_kes = paid_kes + p_amount_kes, paid_at = now() where id = v_p.contributor_id;
  end if;

  update bookings set paid_kes = paid_kes + p_amount_kes where id = v_p.booking_id returning * into v_b;

  v_target := v_b.total_kes + v_b.fees_kes;
  if v_b.status in ('held','collecting') and v_b.paid_kes >= v_target then
    update pass_inventory set held = held - v_b.quantity, sold = sold + v_b.quantity
      where pass_id = v_b.pass_id and visit_date = v_b.visit_date;
    update bookings set status = 'confirmed', confirmed_at = now(), hold_expires_at = null
      where id = v_b.id returning * into v_b;
  end if;
  return v_b;
end $$;

-- Expire holds and failed collections; release inventory; queue refunds. Run every minute via pg_cron.
create or replace function expire_holds() returns int language plpgsql security definer set search_path = public as $$
declare
  v_b bookings%rowtype;
  n int := 0;
begin
  for v_b in select * from bookings
             where status in ('held','collecting') and hold_expires_at < now()
             for update skip locked loop
    update pass_inventory set held = greatest(held - v_b.quantity, 0)
      where pass_id = v_b.pass_id and visit_date = v_b.visit_date;
    if v_b.drop_id is not null then
      update flash_drop_items set claimed = greatest(claimed - v_b.quantity, 0)
        where drop_id = v_b.drop_id and pass_id = v_b.pass_id and visit_date = v_b.visit_date;
    end if;
    insert into refunds (payment_id, amount_kes, reason)
      select id, amount_kes, 'hold_expired' from payments where booking_id = v_b.id and status = 'success';
    update bookings set status = 'expired' where id = v_b.id;
    n := n + 1;
  end loop;
  return n;
end $$;

-- Sync an offline redemption from a scanner (called by Edge Function after verifying device).
create or replace function redeem_booking(p_booking uuid, p_device uuid, p_scanned_at timestamptz)
returns text language plpgsql security definer set search_path = public as $$
declare
  v_b bookings%rowtype;
  v_dev scanner_devices%rowtype;
begin
  select * into v_dev from scanner_devices where id = p_device and active;
  if not found then return 'device_invalid'; end if;
  select * into v_b from bookings where id = p_booking for update;
  if not found then return 'booking_not_found'; end if;
  if v_b.venue_id <> v_dev.venue_id then return 'wrong_venue'; end if;
  if v_b.status = 'redeemed' then
    insert into redemptions (booking_id, device_id, scanned_at, conflict) values (p_booking, p_device, p_scanned_at, true)
      on conflict (booking_id) do update set conflict = true;
    return 'already_redeemed';
  end if;
  if v_b.status <> 'confirmed' then return 'not_confirmed'; end if;
  insert into redemptions (booking_id, device_id, scanned_at) values (p_booking, p_device, p_scanned_at);
  update bookings set status = 'redeemed' where id = p_booking;
  return 'ok';
end $$;

-- Lock down: only these entry points are callable by app users.
revoke all on function apply_payment_success(text,text,bigint,jsonb) from public, anon, authenticated;
revoke all on function expire_holds() from public, anon, authenticated;
revoke all on function redeem_booking(uuid,uuid,timestamptz) from public, anon, authenticated;
grant execute on function create_booking(uuid,date,int,int,price_tier,payment_mode,uuid,uuid[],uuid,text) to authenticated;
grant execute on function open_split(uuid,jsonb,int,boolean) to authenticated;

-- Schedule hold expiry (requires pg_cron enabled in Supabase dashboard → Database → Extensions)
-- select cron.schedule('expire-holds', '* * * * *', $$select expire_holds()$$);
