-- End-to-end DB test: hold → pay → confirm → redeem, oversell guard, split-pay.
\set ON_ERROR_STOP 1
begin;
\ir fixtures.sql

insert into auth.users (id, email, raw_user_meta_data, aud, role)
values ('00000000-0000-0000-0000-000000000001','t@mizani.test','{"full_name":"Test Traveler"}','authenticated','authenticated');

create temp table ctx as
select p.id as pass_id, p.venue_id, (current_date + 3) as d
from passes p where p.title = 'TEST Day Pass';
grant select on ctx to authenticated;

-- 1) solo booking as the traveler
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000001","role":"authenticated"}', true);
create temp table b1 as select * from create_booking((select pass_id from ctx),(select d from ctx),1,1,'resident');
reset role;

do $$ declare v record; begin
  select * into v from pass_inventory where pass_id=(select pass_id from ctx) and visit_date=(select d from ctx);
  assert v.held = 1, 'held should be 1';
  assert (select status from b1) = 'held', 'booking held';
  assert (select total_kes from b1) = 350000, 'price 3,500 KES';
end $$;

-- 2) payment success confirms + moves held→sold, idempotent replay
insert into payments (booking_id, phone, amount_kes, idempotency_key, status, checkout_request_id)
select id, '+254700000000', 350000, 'k1', 'pending', 'ws_CO_1' from b1;
select apply_payment_success('ws_CO_1','QWE123',350000,'{}');
select apply_payment_success('ws_CO_1','QWE123',350000,'{}');
do $$ declare v record; begin
  select * into v from pass_inventory where pass_id=(select pass_id from ctx) and visit_date=(select d from ctx);
  assert v.held = 0 and v.sold = 1, 'sold should be 1';
  assert (select status from bookings where id=(select id from b1)) = 'confirmed', 'confirmed';
  assert (select paid_kes from bookings where id=(select id from b1)) = 350000, 'no double count';
end $$;

-- 3) redeem once, second scan flagged
insert into scanner_devices (id, venue_id, label, device_hash, pin_hash)
select '00000000-0000-0000-0000-0000000000d1', venue_id, 'Gate 1', 'h1', crypt('123456', gen_salt('bf')) from ctx;
do $$ begin
  assert verify_scanner('00000000-0000-0000-0000-0000000000d1','123456') is not null, 'pin ok';
  assert verify_scanner('00000000-0000-0000-0000-0000000000d1','000000') is null, 'bad pin rejected';
  assert redeem_booking((select id from b1),'00000000-0000-0000-0000-0000000000d1', now()) = 'ok', 'first scan ok';
  assert redeem_booking((select id from b1),'00000000-0000-0000-0000-0000000000d1', now()) = 'already_redeemed', 'double scan blocked';
end $$;

-- 4) oversell guard: capacity 1 night stay
create temp table ctx2 as select p.id as pass_id, (current_date + 4) as d from passes p where p.title = 'TEST Night Stay';
grant select on ctx2 to authenticated;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000001","role":"authenticated"}', true);
create temp table b2 as select * from create_booking((select pass_id from ctx2),(select d from ctx2),4,1,'resident','split');
do $$ begin
  begin
    perform create_booking((select pass_id from ctx2),(select d from ctx2),2,1,'resident');
    raise exception 'should have been sold out';
  exception when others then
    assert sqlerrm = 'sold_out', 'expected sold_out, got ' || sqlerrm;
  end;
end $$;

-- 5) split into 4 equal shares + 5% fee each
select open_split((select id from b2), jsonb_build_array(
  jsonb_build_object('phone','+254711000001','name','A','share_kes',450000),
  jsonb_build_object('phone','+254711000002','name','B','share_kes',450000),
  jsonb_build_object('phone','+254711000003','name','C','share_kes',450000),
  jsonb_build_object('phone','+254711000004','name','D','share_kes',450000)));
reset role;

insert into payments (booking_id, contributor_id, phone, amount_kes, idempotency_key, status, checkout_request_id)
select s.booking_id, c.id, c.phone, c.share_kes + c.fee_kes, 'split-'||c.phone, 'pending', 'ws_SP_'||c.phone
from split_contributors c join split_groups s on s.id = c.split_id where s.booking_id = (select id from b2);

select apply_payment_success('ws_SP_'||phone,'R'||right(phone,4), share_kes+fee_kes,'{}')
from split_contributors where phone in ('+254711000001','+254711000002','+254711000003');
do $$ begin assert (select status from bookings where id=(select id from b2)) = 'collecting', '3/4 paid still collecting'; end $$;
select apply_payment_success('ws_SP_+254711000004','R0004', 472500,'{}');
do $$ begin
  assert (select status from bookings where id=(select id from b2)) = 'confirmed', 'all paid → confirmed';
  assert (select paid_kes from bookings where id=(select id from b2)) = 1890000, '18,000 + 5% = 18,900 KES';
end $$;

-- 6) public split page works for anon
select set_config('test.code', (select share_code from split_groups where booking_id=(select id from b2)), true);
set local role anon;
do $$ begin assert (get_split_public(current_setting('test.code'))->>'status') = 'confirmed', 'public split page'; end $$;
reset role;

-- 7) hold expiry releases inventory
update bookings set status='held', hold_expires_at = now() - interval '1 minute' where id = (select id from b2);
update pass_inventory set held = held + 1, sold = sold - 1 where pass_id=(select pass_id from ctx2) and visit_date=(select d from ctx2);
do $$ begin assert expire_holds() >= 1; end $$;
do $$ begin assert (select held from pass_inventory where pass_id=(select pass_id from ctx2) and visit_date=(select d from ctx2)) = 0, 'released'; end $$;

-- 8) audio packs: bought add-on and bundled (free, same venue) are entitled; others are not
insert into addons (kind, title, venue_id, price_kes, r2_key) values
 ('audio_guide','TEST Bought Guide',(select venue_id from ctx),20000,'audio/test-bought.zip'),
 ('audio_guide','TEST Bundled Guide',(select venue_id from ctx),0,'audio/test-bundled.zip'),
 ('audio_guide','TEST Other Venue Guide',(select id from venues where slug='test-stay'),0,'audio/test-other.zip'),
 ('audio_guide','TEST No File Guide',(select venue_id from ctx),0,null);
insert into booking_addons (booking_id, addon_id, price_kes)
select (select id from b1), id, 20000 from addons where title = 'TEST Bought Guide';
update bookings set status = 'confirmed' where id = (select id from b1);

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000001","role":"authenticated"}', true);
create temp table packs as select * from my_audio_packs() where title like 'TEST%';
reset role;
do $$ begin
  assert (select count(*) from packs) = 2, 'two entitled packs';
  assert exists (select 1 from packs where title='TEST Bought Guide' and not bundled), 'bought pack';
  assert exists (select 1 from packs where title='TEST Bundled Guide' and bundled), 'bundled pack';
end $$;

-- a stranger sees none
insert into auth.users (id, email, aud, role)
values ('00000000-0000-0000-0000-000000000009','x@mizani.test','authenticated','authenticated');
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000009","role":"authenticated"}', true);
do $$ begin assert (select count(*) from my_audio_packs() where title like 'TEST%') = 0, 'stranger has no packs'; end $$;
reset role;

-- 9) merchant guards: staff need aal2; can't publish their venue; inventory capacity only
insert into auth.users (id, email, aud, role)
values ('00000000-0000-0000-0000-0000000000a1','m@mizani.test','authenticated','authenticated');
insert into venue_staff (venue_id, user_id, role) values ((select venue_id from ctx), '00000000-0000-0000-0000-0000000000a1', 'venue_manager');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated","aal":"aal1"}', true);
do $$ begin
  assert (select count(*) from my_staff_venues()) = 1, 'staff venue listed before MFA';
  assert not is_venue_staff((select venue_id from ctx)), 'aal1 is not staff';
end $$;
update passes set price_resident_kes = 1 where venue_id = (select venue_id from ctx);
reset role;
do $$ begin assert (select price_resident_kes from passes where title='TEST Day Pass') = 350000, 'aal1 cannot edit passes'; end $$;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated","aal":"aal2"}', true);
update passes set price_resident_kes = 360000 where title = 'TEST Day Pass';
update pass_inventory set capacity = 25 where pass_id = (select pass_id from ctx) and visit_date = (select d from ctx) + 1;
do $$ begin
  begin
    update venues set status = 'draft' where id = (select venue_id from ctx);
    assert false, 'staff must not change status';
  exception when raise_exception then null; end;
  begin
    update pass_inventory set sold = 0 where pass_id = (select pass_id from ctx);
    assert false, 'staff must not touch sold';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
do $$ begin
  assert (select price_resident_kes from passes where title='TEST Day Pass') = 360000, 'aal2 edits passes';
  assert (select capacity from pass_inventory where pass_id=(select pass_id from ctx) and visit_date=(select d from ctx)+1) = 25, 'aal2 sets capacity';
end $$;

-- 10) corporate: creator becomes owner, KRA PIN format, add member by email, invoice for admins only
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000001","role":"authenticated"}', true);
do $$ begin
  begin
    insert into groups (type, name, kra_pin, created_by) values ('company','TEST Co','BAD','00000000-0000-0000-0000-000000000001');
    assert false, 'bad KRA PIN must fail';
  exception when check_violation then null; end;
end $$;
insert into groups (type, name, kra_pin, created_by) values ('company','TEST Co','P051234567X','00000000-0000-0000-0000-000000000001');
create temp table g1 as select id from groups where name = 'TEST Co';
select add_group_member_by_email((select id from g1), 'X@mizani.test');
create temp table cb as select * from create_booking((select pass_id from ctx),(select d from ctx)+2,1,1,'resident','corporate',null,'{}',(select id from g1));
do $$ begin
  assert (select count(*) from group_roster((select id from g1))) = 2, 'owner + member';
  assert (select role from group_members where group_id=(select id from g1) and user_id='00000000-0000-0000-0000-000000000001') = 'owner', 'creator is owner';
  assert group_invoice((select id from cb))->'group'->>'kra_pin' = 'P051234567X', 'owner gets invoice';
end $$;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000009","role":"authenticated"}', true);
do $$ begin assert group_invoice((select id from cb)) is null, 'plain member gets no invoice'; end $$;
reset role;

-- 11) admin needs aal2; reviews a resident verification
insert into auth.users (id, email, aud, role)
values ('00000000-0000-0000-0000-0000000000ad','admin@mizani.test','authenticated','authenticated');
select set_config('request.jwt.claims', '', true); -- act as the server (no auth.uid) to grant admin
update profiles set role = 'admin' where id = '00000000-0000-0000-0000-0000000000ad';
insert into resident_verifications (user_id, doc_type, storage_path, status)
values ('00000000-0000-0000-0000-000000000009','national_id','00000000-0000-0000-0000-000000000009/id.jpg','pending');
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000ad","role":"authenticated","aal":"aal1"}', true);
do $$ begin
  assert am_i_admin_account(), 'admin account recognised';
  assert not is_admin(), 'aal1 admin is not admin';
end $$;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000ad","role":"authenticated","aal":"aal2"}', true);
select admin_review_resident((select id from resident_verifications where user_id='00000000-0000-0000-0000-000000000009'), true);
reset role;
do $$ begin
  assert (select resident_status from profiles where id='00000000-0000-0000-0000-000000000009') = 'verified', 'resident verified';
  assert (select storage_path from resident_verifications where user_id='00000000-0000-0000-0000-000000000009') is null, 'doc path cleared';
end $$;

select 'ALL BOOKING TESTS PASSED' as result;
rollback;
