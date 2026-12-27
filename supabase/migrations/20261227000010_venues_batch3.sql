-- Draft venues imported from venues/batch3.csv (reviewed by owner). Hidden until each venue confirms listing, rates and footage.
insert into origin_cities (slug, name, geo) values
 ('nairobi','Nairobi', st_point(36.8219,-1.2921)::geography),
 ('mombasa','Mombasa', st_point(39.6682,-4.0435)::geography)
on conflict (slug) do nothing;
insert into regions (slug, name) values
 ('nairobi','Nairobi & Karen/Ngong'), ('central','Central Kenya'),
 ('rift','Rift Valley'), ('coast','Coast')
on conflict (slug) do nothing;

insert into venues (name, slug, region_slug, description, geo, address, status, vibes, budget, road_notes, best_season, gate_phone)
values ('Ol Pejeta Conservancy', 'ol-pejeta-conservancy', 'central', 'Not-for-profit wildlife conservancy near Nanyuki whose day entry includes an all-day game drive (7am-7pm) and the Sweetwaters Chimpanzee Sanctuary, with paid extras such as lion tracking, night game drives and meeting the northern white rhinos.',
        st_point(36.8600944, 0.004583)::geography, 'Ol Pejeta Conservancy, Private Bag 10400, Nanyuki, Laikipia County, Kenya (entry via Rongai and Serat gates)', 'draft', '{family,adventure,romantic}'::text[],
        'under_3k'::budget_tier, 'Entry and exit strictly through Rongai and Serat gates, 7:00am-7:00pm; gates are cashless, book entry online at bookings.olpejetaconservancy.org; no driving inside after 7pm. Coordinates are the conservancy centroid (OSM relation), not a gate.', null, '+254707187141')
on conflict (slug) do nothing;
insert into passes (venue_id, title, kind, description, min_guests, max_guests, price_resident_kes, active)
select id, 'Daily Conservancy Entry (EA Citizen Adult)', 'day_pass'::pass_kind, 'per EA citizen adult, single entry for day visitors (24h for overnight guests), Jan-Dec 2026 tariff, incl. VAT; EA citizen child (3-11) KES 1,000; under 3 free; pre-booked student groups (min 10) KES 500; EA resident adult KES 3,500 / child KES 1,750; non-resident adult USD 110 / child USD 55; vehicle entry extra: up to 6 seats KES 1,000 (7-14 seats KES 5,000 per web page; PDF says 7-12 seats); re-entry requires a new fee; conservation experiences (lion tracking, night drive, northern white rhinos etc.) USD 70 per adult extra; camping KES 3,500 per adult per night | Sources: https://olpejetaconservancy.org/our_team-2-2/;https://www.olpejetaconservancy.org/wp-content/uploads/2026/10/OPC-Tariff-Guide-2026-Updated.pdf;https://www.openstreetmap.org/relation/13764596', 1, 1, 200000, false
from venues v where slug = 'ol-pejeta-conservancy'
  and not exists (select 1 from passes p where p.venue_id = v.id and p.title = 'Daily Conservancy Entry (EA Citizen Adult)');

insert into venues (name, slug, region_slug, description, geo, address, status, vibes, budget, road_notes, best_season, gate_phone)
values ('Mount Kenya National Park (Sirimon Gate)', 'mount-kenya-national-park-sirimon-gate', 'central', 'KWS mountain park and UNESCO World Heritage Site around Africa''s second-highest peak (Batian 5,199 m), with the Sirimon Gate one of three official gates used for high-altitude trekking towards Point Lenana.',
        st_point(37.2465893, 0.0051901)::geography, 'Sirimon Gate, off the Nanyuki-Meru Road, near Timau, Kenya', 'draft', '{adventure}'::text[],
        'under_3k'::budget_tier, 'KWS: Sirimon Gate is 200 km from Nairobi off the Nanyuki-Meru Road (Naro Moru Gate 188 km, Chogoria Gate ~210 km); gates open 6:00-18:00 unless staying overnight; KWS bandas at Sirimon (Mbugani Homes) and public campsites. Coordinates are Sirimon Gate (OSM).', null, '+254723690482')
on conflict (slug) do nothing;
insert into passes (venue_id, title, kind, description, min_guests, max_guests, price_resident_kes, active)
select id, 'Park Entry (East African Citizen Adult)', 'day_pass'::pass_kind, 'per EA citizen adult, daily park entry; EA citizen child KES 400; Kenya resident adult KES 1,100 / child KES 550; non-resident adult USD 70 / child USD 35; African citizen adult USD 30 / child USD 15; camping, bandas, guides/porters and multi-day climbs charged separately (each day in the park incurs a daily fee). KWS fees per Legal Notice 160 of 2025 (in force 1 Oct 2025); a High Court conservatory order (Justice Chigiti, KTF petition) barred these rates pending determination, but they are still the rates published by KWS and charged on KWSPay eCitizen (cashless). | Sources: https://kws.go.ke/park/mt-kenya-national-park/;https://www.openstreetmap.org/way/220441772;https://www.standardmedia.co.ke/business/crime-and-justice/article/2001530987/court-bars-kws-from-charging-new-conservation-rates', 1, 1, 80000, false
from venues v where slug = 'mount-kenya-national-park-sirimon-gate'
  and not exists (select 1 from passes p where p.venue_id = v.id and p.title = 'Park Entry (East African Citizen Adult)');

insert into venues (name, slug, region_slug, description, geo, address, status, vibes, budget, road_notes, best_season, gate_phone)
values ('Mount Kenya Wildlife Conservancy Animal Rescue Centre', 'mount-kenya-wildlife-conservancy-animal-orphanage', 'central', 'Animal rescue and rehabilitation centre (the Animal Orphanage) at the foot of Mount Kenya, beside Fairmont Mount Kenya Safari Club, offering guided tours of rescued animals and its mountain bongo programme.',
        st_point(37.1287023, -0.0356192)::geography, 'Mount Kenya Safari Club Road 1, Nanyuki, P.O. Box 288-10400, Kenya', 'draft', '{family}'::text[],
        'under_3k'::budget_tier, 'Conservancy says it is 10 km from Nanyuki town on Mount Kenya Safari Club Road; open daily 9:00am-4:00pm; pays by card, cash (KES) or M-Pesa till; contact ahead for group/school visits. Coordinates are the Animal Orphanage (OSM).', null, '+254110235068')
on conflict (slug) do nothing;
insert into passes (venue_id, title, kind, description, min_guests, max_guests, price_resident_kes, active)
select id, 'Animal Rescue Centre Entry (Citizen Adult)', 'day_pass'::pass_kind, 'per citizen adult (13+ yrs), guided visit to Animal Rescue and Rehabilitation Centre; citizen child (6-12) KES 500; resident adult KES 2,000 / child KES 1,000; non-resident adult USD 40 / child USD 20; 0-5 yrs free; rates undated on the page | Sources: https://mountkenyawildlifeconservancy.org/plan-your-visit;https://www.openstreetmap.org/node/13261336197', 1, 1, 100000, false
from venues v where slug = 'mount-kenya-wildlife-conservancy-animal-orphanage'
  and not exists (select 1 from passes p where p.venue_id = v.id and p.title = 'Animal Rescue Centre Entry (Citizen Adult)');

insert into venues (name, slug, region_slug, description, geo, address, status, vibes, budget, road_notes, best_season, gate_phone)
values ('Ol Donyo Sabuk National Park', 'ol-donyo-sabuk-national-park', 'central', 'KWS scenic park on Ol Donyo Sabuk (Kilimambogo) mountain east of Thika, known for hiking trails, panoramic views, the historic McMillan burial site and picnic, camping and team-building grounds.',
        st_point(37.2613992, -1.1345347)::geography, 'Main gate near Donyo town, off Thika-Garissa Road via Makutano junction, Machakos County, Kenya', 'draft', '{adventure,family,group_villa}'::text[],
        'under_3k'::budget_tier, 'KWS: ~85 km from Nairobi to Thika, then 22 km along Garissa Road to Makutano junction, turn right at KWS signage, 4 km all-weather murram road to Donyo town, then right 2 km to the main gate; gates 6:00-18:00. Coordinates are the park area centroid (OSM way), not the gate.', null, '+254742869016')
on conflict (slug) do nothing;
insert into passes (venue_id, title, kind, description, min_guests, max_guests, price_resident_kes, active)
select id, 'Park Entry (East African Citizen Adult)', 'day_pass'::pass_kind, 'per EA citizen adult, daily park entry; EA citizen child KES 250; Kenya resident adult KES 675 / child KES 350; non-resident adult USD 50 / child USD 25; African citizen adult USD 20 / child USD 10; camping (Turacco public, Summit Lookout special) and vehicles charged separately. KWS fees per Legal Notice 160 of 2025 (in force 1 Oct 2025); a High Court conservatory order (Justice Chigiti, KTF petition) barred these rates pending determination, but they are still the rates published by KWS and charged on KWSPay eCitizen (cashless). | Sources: https://kws.go.ke/park/oldonyo-sabuk-national-park;https://www.openstreetmap.org/way/238284006;https://www.standardmedia.co.ke/business/crime-and-justice/article/2001530987/court-bars-kws-from-charging-new-conservation-rates', 1, 1, 50000, false
from venues v where slug = 'ol-donyo-sabuk-national-park'
  and not exists (select 1 from passes p where p.venue_id = v.id and p.title = 'Park Entry (East African Citizen Adult)');

insert into venues (name, slug, region_slug, description, geo, address, status, vibes, budget, road_notes, best_season, gate_phone)
values ('Blue Post Hotel (Chania & Thika Falls)', 'blue-post-hotel-thika', 'central', 'Historic hotel started in 1908 on a 32-acre property between the Thika and Chania rivers and their two waterfalls, with 32 rooms, gardens, a restaurant overlooking Chania Falls and conference grounds.',
        st_point(37.0673317, -1.0245981)::geography, 'Off Thika Superhighway (Meru-Nairobi Highway), about 5 km from Thika town, Kenya', 'draft', '{romantic,family,workation}'::text[],
        '3k_10k'::budget_tier, 'Hotel says it is just off the Thika Superhighway about 5 km from Thika town. Coordinates are the Blue Post Hotel (OSM node).', null, '+254721578245')
on conflict (slug) do nothing;
insert into passes (venue_id, title, kind, description, min_guests, max_guests, price_resident_kes, active)
select id, 'Standard Room, Single Bed & Breakfast (Resident)', 'night_stay'::pass_kind, 'per room per night, standard room single occupancy, bed & breakfast, resident rate (non-resident KES 6,600); standard double B&B KES 6,000 resident / 8,000 non-resident; single half board KES 6,000; single full board KES 7,500 (another hotel rate page lists 6,200); junior executive B&B KES 7,700, executive B&B KES 8,700, superior B&B KES 12,900 (resident); extra bed KES 2,800; rate table undated; falls walkway/nature park fees not published on the official site | Sources: https://www.blueposthotel.co.ke/pricingTablerooms.html;https://blueposthotel.co.ke/pricingtableroom.html;https://www.openstreetmap.org/node/711491756', 1, 1, 440000, false
from venues v where slug = 'blue-post-hotel-thika'
  and not exists (select 1 from passes p where p.venue_id = v.id and p.title = 'Standard Room, Single Bed & Breakfast (Resident)');

insert into venues (name, slug, region_slug, description, geo, address, status, vibes, budget, road_notes, best_season, gate_phone)
values ('Olorgesailie Prehistoric Site', 'olorgesailie-prehistoric-site', 'nairobi', 'National Museums of Kenya Acheulean site on the Magadi Road, known as a ''factory of stone tools'', with in-situ handaxe fields, fossils of extinct elephants and hippos, a museum pavilion, nature trail, campsite and bandas below Mt. Olorgesailie.',
        st_point(36.4444724, -1.577817)::geography, 'Olorgesailie (NMK) Road, off Magadi Road, Keekonyokie ward, Kajiado West, Kajiado County, Kenya', 'draft', '{culture,family,adventure}'::text[],
        'under_3k'::budget_tier, 'NMK: accessible by private transport via Magadi Road, approximately 1.5-2 hours from Nairobi (no single minute figure, so drive_minutes left blank). NMK sources disagree on distance (nmk.go.ke ~70 km; museums.or.ke ~90 km). No cash; tickets via eCitizen or onsite. Coordinates = OSM museum node.', 'Dry months (July-October)', '+254110003336')
on conflict (slug) do nothing;
insert into passes (venue_id, title, kind, description, min_guests, max_guests, price_resident_kes, active)
select id, 'Site Entry (Kenya/EA Citizen Adult)', 'day_pass'::pass_kind, 'per Kenya/East African citizen adult, site admission; citizen child KES 100; residents & rest of Africa USD 6 adult / USD 3 child; foreigners USD 8 adult / USD 4 child. Same figures in NMK notice (effective 7 May 2026, LN 79/2025) and in LN 246 of 2026 (commenced 19 Nov 2026), so no conflict. Extras on museums.or.ke (undated): camping citizen adult KES 300; citizen deluxe banda KES 1,200 single / 1,500 double, standard KES 1,000 / 1,200; mountain guide KES 5,000 per group (max 5); baboon camp guide KES 500 pp; picnic fee adult KES 200. Hours 8:30am-5:30pm daily (one NMK page says to 6pm). Payment via eCitizen, no cash. | Sources: https://nmk.go.ke/olorgesailie-prehistoric-site/;https://museums.or.ke/olorgesailie;https://museums.or.ke/wp-content/uploads/2026/04/Revision-of-NMK-admission-fees-2026-Website.pdf;https://kenyalaw.org/akn/ke/act/ln/2026/246;https://www.openstreetmap.org/node/474970034', 1, 1, 20000, false
from venues v where slug = 'olorgesailie-prehistoric-site'
  and not exists (select 1 from passes p where p.venue_id = v.id and p.title = 'Site Entry (Kenya/EA Citizen Adult)');

insert into venues (name, slug, region_slug, description, geo, address, status, vibes, budget, road_notes, best_season, gate_phone)
values ('Lukenya Getaway', 'lukenya-getaway', 'central', 'Alcohol-free resort and conference venue at the foot of the Lukenya Hills where day visitors use the pool and grounds, ball games, garden walks and Lukenya Hills hikes, with high ropes, quad bikes and bonfires bookable and impalas and ostriches on the lawns.',
        st_point(37.0434675, -1.4477077)::geography, 'Lukenya Village Road, Lukenya, Athi River (Mavoko), Machakos County, Kenya (off Mombasa Road)', 'draft', '{family,adventure,workation}'::text[],
        'under_3k'::budget_tier, 'Official FAQ: 45-minute drive from Nairobi along Mombasa Road; 20 minutes from JKIA via the Nairobi Expressway. Free parking. Coordinates = OSM hotel way.', null, '+254727880488')
on conflict (slug) do nothing;
insert into venue_drive_times (venue_id, origin_slug, minutes)
select id, 'nairobi', 45 from venues where slug = 'lukenya-getaway'
on conflict do nothing;
insert into passes (venue_id, title, kind, description, min_guests, max_guests, price_resident_kes, active)
select id, 'Day Visit (Adult)', 'day_pass'::pass_kind, 'per adult day visit, includes pool and grounds; child KES 250; bonfire KES 500 pp extra; quad bikes and high ropes bookable but no price published; rooms from KES 10,000/night single B&B (double B&B 16,000, HB 19,000, FB 22,000); 2026 rates apply all year except the holiday season (Christmas package full board from KES 17,000 single / 25,000 double per room, 23 Dec 2026-2 Jan 2027). Alcohol-free property; no pets; M-Pesa or card, no cash. | Sources: http://lukenyagetaway.com/view-rate-card;https://lukenyagetaway.com/faq;https://lukenyagetaway.com/experience/quad-bikes;https://www.openstreetmap.org/way/284663811', 1, 1, 50000, false
from venues v where slug = 'lukenya-getaway'
  and not exists (select 1 from passes p where p.venue_id = v.id and p.title = 'Day Visit (Adult)');

insert into venues (name, slug, region_slug, description, geo, address, status, vibes, budget, road_notes, best_season, gate_phone)
values ('Maanzoni Lodge', 'maanzoni-lodge', 'central', 'Three-star conference and leisure lodge in the savannah outside Nairobi with a swimming pool, manicured gardens, restaurant and bar, and guided nature walks, birdwatching and hiking.',
        st_point(37.0956696, -1.5049694)::geography, 'Off Nairobi-Mombasa Road, Kyumbi/Lukenya, Athi River, Machakos County, Kenya (P.O. Box 611-00204 Athi River)', 'draft', '{romantic,workation,family}'::text[],
        '3k_10k'::budget_tier, 'Coordinates = OSM node for Maanzoni Lodge on Nairobi-Mombasa Road. No official drive time published.', null, '+254705640275')
on conflict (slug) do nothing;
insert into passes (venue_id, title, kind, description, min_guests, max_guests, price_resident_kes, active)
select id, 'Weekend B&B Night (Double Room)', 'night_stay'::pass_kind, 'per double room per night, bed & breakfast, weekend/holiday rate (= KES 8,000 per person sharing); weekend single B&B 11,000, double HB 18,000 / FB 20,000, single HB 14,000 / FB 16,000; weekday rack: single B&B 16,000 / HB 20,000 / FB 23,000, double B&B 20,000 / HB 26,000 / FB 32,000. Rate card image uploaded May 2026 (filename says ''edited June 2024''); an older PDF on the same site shows lower figures. Check-in 12pm, check-out 10am; late check-out KES 6,000-8,000; 75% non-refundable deposit. Day-visitor/pool pass price not published. | Sources: https://www.maanzonihotels.co.ke/maanzoni-lodge/downloads;https://maanzonihotels.co.ke/maanzoni-lodge/wp-content/uploads/2026/05/ACCOMMODATION-RATES-EDITED-JUNE-2024-Copy-1.jpg;https://www.maanzonihotels.co.ke/maanzoni-lodge/facilities-services/;https://www.openstreetmap.org/node/6226894925', 1, 1, 1600000, false
from venues v where slug = 'maanzoni-lodge'
  and not exists (select 1 from passes p where p.venue_id = v.id and p.title = 'Weekend B&B Night (Double Room)');

insert into venues (name, slug, region_slug, description, geo, address, status, vibes, budget, road_notes, best_season, gate_phone)
values ('Machakos People''s Park', 'machakos-peoples-park', 'central', 'County-run public park in Machakos town with an amphitheatre, restaurants, a children''s area and grounds hired for parties, weddings and events, where individual entry is free under the Machakos County Finance Act 2025.',
        st_point(37.2337629, -1.539544)::geography, 'Mua ward, Machakos Town, Machakos County, Kenya', 'draft', '{family,group_villa}'::text[],
        'under_3k'::budget_tier, 'No official drive time published. Coordinates = OSM park way.', null, null)
on conflict (slug) do nothing;
insert into passes (venue_id, title, kind, description, min_guests, max_guests, price_resident_kes, active)
select id, 'Individual Entry', 'day_pass'::pass_kind, 'individual entrance FREE per Machakos County Finance Act 2025 (No. 4 of 2025, commenced 23 Oct 2025), Third Schedule Part 9B; published county charges: photography Thu-Sun KES 100 per person per day; small parties 1-10 free, 11-25 persons KES 2,000, 26-50 KES 5,000, 51-100 KES 10,000, 100+ KES 15,000; wedding KES 15,000; outside catering KES 5,000. Ride/zipline/boat prices are set by on-site concessionaires and not published by the county. Price is KES 0: drop this row if the marketplace needs a paid pass. | Sources: https://machakosassembly.go.ke/wp-content/uploads/2025/11/THE-MACHAKOS-COUNTY-FINANCE-ACT-2025.pdf;https://www.openstreetmap.org/way/292443263', 1, 1, 0, false
from venues v where slug = 'machakos-peoples-park'
  and not exists (select 1 from passes p where p.venue_id = v.id and p.title = 'Individual Entry');
