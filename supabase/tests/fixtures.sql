-- Test-only fixtures. Loaded inside booking_flow.sql's transaction and rolled back;
-- never seeded into any database.
insert into venues (name, slug, region_slug, description, geo, status, vibes, budget, road)
values
 ('TEST Day Venue','test-day','coast','Test fixture.', st_point(39.58,-4.32)::geography,'live','{family}','3k_10k','saloon'),
 ('TEST Stay Venue','test-stay','rift','Test fixture.', st_point(36.35,-0.77)::geography,'live','{group_villa}','luxury','suv');

insert into passes (venue_id, title, kind, min_guests, max_guests, price_resident_kes, price_nonres_usd,
                    includes_meals, includes_activities, inclusions, group_eligible)
select id,'TEST Day Pass','day_pass'::pass_kind,1,1,350000,4000,true,false,'{}'::text[],true from venues where slug='test-day'
union all
select id,'TEST Night Stay','night_stay'::pass_kind,2,6,1800000,22000,false,false,'{}'::text[],true from venues where slug='test-stay';

insert into pass_inventory (pass_id, visit_date, capacity)
select p.id, d::date, case when p.kind='night_stay' then 1 else 20 end
from passes p join venues v on v.id = p.venue_id and v.slug like 'test-%'
cross join generate_series(current_date, current_date + 30, interval '1 day') d;
