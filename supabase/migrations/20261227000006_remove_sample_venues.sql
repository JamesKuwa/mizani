-- Remove the 3 fictional sample-* venues and everything linked to them.
-- Mizani carries no fictional data in the live database (owner decision 2026-12-27).
-- Origin cities, regions and fx rates are kept.

delete from redemptions where booking_id in (
  select b.id from bookings b join venues v on v.id = b.venue_id where v.slug like 'sample-%');
delete from refunds where payment_id in (
  select p.id from payments p join bookings b on b.id = p.booking_id
  join venues v on v.id = b.venue_id where v.slug like 'sample-%');
delete from payments where booking_id in (
  select b.id from bookings b join venues v on v.id = b.venue_id where v.slug like 'sample-%');
-- cascades booking_addons, split_groups, split_contributors
delete from bookings where venue_id in (select id from venues where slug like 'sample-%');
delete from payouts  where venue_id in (select id from venues where slug like 'sample-%');

-- Fictional add-ons seeded with the samples (no real add-on products yet).
delete from booking_addons where addon_id in (
  select id from addons
   where venue_id in (select id from venues where slug like 'sample-%')
      or title in ('Naivasha & Hell''s Gate Offline Audio Tour',
                   'Nairobi–Naivasha Offline Corridor Map & Wildlife Checklist'));
delete from addons
 where venue_id in (select id from venues where slug like 'sample-%')
    or title in ('Naivasha & Hell''s Gate Offline Audio Tour',
                 'Nairobi–Naivasha Offline Corridor Map & Wildlife Checklist');

-- Cascades drive times, staff, scanner devices, media, passes, pass inventory, flash drop items.
delete from venues where slug like 'sample-%';
