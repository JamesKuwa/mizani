-- Mizani sample data (fictional venues for development only)
insert into origin_cities (slug, name, geo) values
 ('nairobi','Nairobi', st_point(36.8219,-1.2921)::geography),
 ('mombasa','Mombasa', st_point(39.6682,-4.0435)::geography);

insert into regions (slug, name) values
 ('nairobi','Nairobi & Karen/Ngong'), ('central','Central Kenya'),
 ('rift','Rift Valley'), ('coast','Coast');

insert into fx_rates (day, usd_kes) values (current_date, 129.0000);

with v as (
  insert into venues (name, slug, region_slug, description, geo, status, vibes, budget, road, road_notes,
                      signal_safaricom, signal_airtel, parking_notes, best_season, gate_phone, emergency_phone)
  values
   ('Sample Tea Farm Picnic','sample-tea-farm','central','Picnic among tea rows with a short waterfall walk.',
     st_point(36.66,-1.15)::geography,'live','{romantic,family}','3k_10k','saloon','Tarmac to the gate, 300 m murram.',4,3,'Guarded, 20 cars','Jun–Oct','+254700000001','+254700000099'),
   ('Sample Naivasha Lakeside Cottage','sample-naivasha-cottage','rift','Two-bedroom cottage on the lake shore.',
     st_point(36.35,-0.77)::geography,'live','{group_villa,romantic}','luxury','suv','2 km rough murram after Moi South Lake Rd.',3,2,'Inside compound','All year','+254700000002','+254700000099'),
   ('Sample Diani Beach Day Pass','sample-diani-day','coast','Beach club day pass with lunch and pool.',
     st_point(39.58,-4.32)::geography,'live','{family,romantic}','3k_10k','saloon','Tarmac all the way.',5,4,'Guarded lot','Dec–Mar, Jul–Oct','+254700000003','+254700000099')
  returning id, slug
)
insert into venue_drive_times (venue_id, origin_slug, minutes)
select id, o.slug, case
   when v.slug='sample-tea-farm'        and o.slug='nairobi' then 50
   when v.slug='sample-naivasha-cottage' and o.slug='nairobi' then 110
   when v.slug='sample-diani-day'        and o.slug='mombasa' then 60
   end
from v cross join origin_cities o
where (v.slug in ('sample-tea-farm','sample-naivasha-cottage') and o.slug='nairobi')
   or (v.slug='sample-diani-day' and o.slug='mombasa');

insert into passes (venue_id, title, kind, min_guests, max_guests, price_resident_kes, price_nonres_usd,
                    includes_meals, includes_activities, inclusions, group_eligible)
select id, 'Picnic + Waterfall Walk for 2','bundle'::pass_kind,2,2,450000,6000,true,true,'{Picnic basket,Guided walk}'::text[],false from venues where slug='sample-tea-farm'
union all
select id, 'Sun–Mon Cottage Escape (up to 6)','night_stay'::pass_kind,2,6,1800000,22000,false,false,'{1 night,Breakfast}'::text[],true from venues where slug='sample-naivasha-cottage'
union all
select id, 'Beach Club Day Pass','day_pass'::pass_kind,1,1,350000,4000,true,false,'{Lunch,Pool,Loungers}'::text[],true from venues where slug='sample-diani-day';

insert into pass_inventory (pass_id, visit_date, capacity)
select p.id, d::date, case when p.kind='night_stay' then 1 else 20 end
from passes p cross join generate_series(current_date, current_date + 30, interval '1 day') d;

insert into addons (kind, title, region_slug, price_kes) values
 ('audio_guide','Naivasha & Hell''s Gate Offline Audio Tour','rift',40000),
 ('corridor_map','Nairobi–Naivasha Offline Corridor Map & Wildlife Checklist','rift',30000);
