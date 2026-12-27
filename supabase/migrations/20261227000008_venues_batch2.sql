-- Draft venues imported from venues/batch2.csv (reviewed by owner). Hidden until each venue confirms listing, rates and footage.
insert into origin_cities (slug, name, geo) values
 ('nairobi','Nairobi', st_point(36.8219,-1.2921)::geography),
 ('mombasa','Mombasa', st_point(39.6682,-4.0435)::geography)
on conflict (slug) do nothing;
insert into regions (slug, name) values
 ('nairobi','Nairobi & Karen/Ngong'), ('central','Central Kenya'),
 ('rift','Rift Valley'), ('coast','Coast')
on conflict (slug) do nothing;

insert into venues (name, slug, region_slug, description, geo, address, status, vibes, budget, road_notes, best_season, gate_phone)
values ('Hell''s Gate National Park', 'hells-gate-national-park', 'rift', 'KWS scenic park gazetted in 1984 (about 68 km²) in the Rift Valley floor near Lake Naivasha, known for cliffs, gorges, Fischer''s Tower, geothermal features, hiking, cycling and rock climbing.',
        st_point(36.3690317, -0.8525455)::geography, 'Elsa Gate, off Moi South Lake Road, Naivasha, Nakuru County, Kenya', 'draft', '{adventure,family}'::text[],
        'under_3k'::budget_tier, 'KWS: from Nairobi take the A104 to Naivasha, then Moi South Lake Road; Elsa Gate is 25 km from the Moi South Lake Road junction; public transport operates. Gates open 6:00-18:00. Coordinates are Elsa Gate (OSM).', null, '+254800597000')
on conflict (slug) do nothing;
insert into passes (venue_id, title, kind, description, min_guests, max_guests, price_resident_kes, active)
select id, 'Park Entry (East African Citizen Adult)', 'day_pass'::pass_kind, 'per EA citizen adult, single entry up to 24h (KWS fees in force from 1 Oct 2025); EA citizen child KES 250; Kenya resident adult KES 675 / child KES 350; non-resident adult USD 50 / child USD 25; African citizen adult USD 20 / child USD 10; cycling and camping are special activities charged separately; pay via KWSPay eCitizen (cashless) KWS fees under Legal Notice 160 of 2025 (in force 1 Oct 2025); a High Court conservatory order of 2 Oct 2025 (KTF petition) suspended them, no final ruling found, and KWSPay still charges these rates as of Dec 2026. | Sources: https://kws.go.ke/park/hells-gate-national-park;https://www.openstreetmap.org/way/248819940;https://www.openstreetmap.org/way/132380405;https://kenyalaw.org/akn/ke/act/ln/2025/160/eng@2025-09-22;https://www.standardmedia.co.ke/business/crime-and-justice/article/2001530987/court-bars-kws-from-charging-new-conservation-rates', 1, 1, 50000, false
from venues v where slug = 'hells-gate-national-park'
  and not exists (select 1 from passes p where p.venue_id = v.id and p.title = 'Park Entry (East African Citizen Adult)');

insert into venues (name, slug, region_slug, description, geo, address, status, vibes, budget, road_notes, best_season, gate_phone)
values ('Crescent Island Game Sanctuary', 'crescent-island-game-sanctuary', 'rift', 'Private game sanctuary on a Lake Naivasha island offering walking safaris among wildlife, open 8:30am with last entry 4:30pm and closing 5:45pm.',
        st_point(36.4087495, -0.7770101)::geography, 'Crescent Island, Lake Naivasha (boat access from Moi South Lake Road shore), Naivasha, Kenya', 'draft', '{family,adventure,romantic}'::text[],
        'under_3k'::budget_tier, 'Currently accessible by boat only; boat transfers are arranged and paid separately with lake operators (priced per boat, max 7 people, return). Entry is paid on arrival at the island, not to boatmen.', null, '+254759636468')
on conflict (slug) do nothing;
insert into passes (venue_id, title, kind, description, min_guests, max_guests, price_resident_kes, active)
select id, 'Walking Safari Entry (Kenya Citizen Adult)', 'day_pass'::pass_kind, 'per Kenya citizen adult, single entry, valid 1 Jan-31 Dec 2026 (proof of ID required); citizen child KES 400; Kenya resident adult KES 1,100 / child KES 550; non-resident adult USD 33 / student USD 22 / child USD 16; children charged 5-15 yrs; boat transfer NOT included; guides free, first come first served | Sources: https://www.crescentisland.co/entry-fees;https://www.crescentisland.co/important-info;https://www.openstreetmap.org/way/1072030272', 1, 1, 80000, false
from venues v where slug = 'crescent-island-game-sanctuary'
  and not exists (select 1 from passes p where p.venue_id = v.id and p.title = 'Walking Safari Entry (Kenya Citizen Adult)');

insert into venues (name, slug, region_slug, description, geo, address, status, vibes, budget, road_notes, best_season, gate_phone)
values ('Elsamere (Joy Adamson Centre)', 'elsamere-joy-adamson-centre', 'rift', 'Former lakeside home of Joy and George Adamson, run by the Elsa Conservation Trust, where day visitors watch the Joy Adamson documentary, tour the museum and take high tea by Lake Naivasha.',
        st_point(36.3150369, -0.813306)::geography, 'Moi South Lake Road, Naivasha, Kenya', 'draft', '{culture,romantic,family}'::text[],
        'under_3k'::budget_tier, null, null, '+254722648123')
on conflict (slug) do nothing;
insert into passes (venue_id, title, kind, description, min_guests, max_guests, price_resident_kes, active)
select id, 'Day Visit + High Tea', 'bundle'::pass_kind, 'per adult: Joy Adamson documentary + museum tour + lakeside high tea; KES 1,200 or USD 15; children 3-12 KES 600; rates include VAT and catering levy; other published: 1-hr boat ride KES 4,000 per boat (max 7), boat to Crescent Island KES 8,000 per boat; advance booking recommended | Sources: https://elsaconservationtrust.org/visit-and-experience/stay-at-elsamere-lodge-naivasha;https://www.openstreetmap.org/way/1055404263', 1, 1, 120000, false
from venues v where slug = 'elsamere-joy-adamson-centre'
  and not exists (select 1 from passes p where p.venue_id = v.id and p.title = 'Day Visit + High Tea');

insert into venues (name, slug, region_slug, description, geo, address, status, vibes, budget, road_notes, best_season, gate_phone)
values ('Sanctuary Farm', 'sanctuary-farm-naivasha', 'rift', 'Family-run working farm and 450-acre private wildlife conservancy on Lake Naivasha offering guided horseback safaris among giraffe, zebra and antelope, plus night game drives and cottages.',
        st_point(36.421761, -0.794241)::geography, 'Sanctuary Farm, Moi South Lake Road, Naivasha, Kenya (PO Box 515)', 'draft', '{adventure,family,romantic}'::text[],
        '3k_10k'::budget_tier, 'Official FAQ: Naivasha is 90 km from Nairobi, about 1.5 hours'' drive (figure is to Naivasha, not the farm gate). Hippos roam at night; no walking after 6:45pm.', null, '+254717449113')
on conflict (slug) do nothing;
insert into passes (venue_id, title, kind, description, min_guests, max_guests, price_resident_kes, active)
select id, 'Horseback Safari (30 min)', 'activity'::pass_kind, 'per person, 30-minute guided horseback ride (KES 3,000 / USD 23); 1 hr KES 5,000 / USD 40; 2 hr KES 7,000 / USD 55; prior reservation required via stables; rides 7am-5pm; official pages state min age 3 on the safari page and 4 on the Dec 2026 blog | Sources: https://sanctuaryfarmkenya.com/travel-spot-guide/horseback-safari-naivasha;https://sanctuaryfarmkenya.com/horse-riding-naivasha;https://sanctuaryfarmkenya.com/;https://sanctuaryfarmkenya.com/contact-us', 1, 1, 300000, false
from venues v where slug = 'sanctuary-farm-naivasha'
  and not exists (select 1 from passes p where p.venue_id = v.id and p.title = 'Horseback Safari (30 min)');

insert into venues (name, slug, region_slug, description, geo, address, status, vibes, budget, road_notes, best_season, gate_phone)
values ('Mount Longonot National Park', 'mount-longonot-national-park', 'rift', 'A KWS national park gazetted in 1983 protecting a dormant stratovolcano (last erupted 1863) with guided hikes and a crater-rim walk.',
        st_point(36.4571819, -0.9243961)::geography, 'Off Nairobi–Nakuru highway, Mai Mahiu ward, Naivasha, Nakuru County (KWS: 90 km from Nairobi)', 'draft', '{adventure}'::text[],
        'under_3k'::budget_tier, 'KWS: accessible from Nairobi, 90 km on the Nairobi–Nakuru highway; gates 6:00 AM–6:00 PM.', null, '0774 337577')
on conflict (slug) do nothing;
insert into passes (venue_id, title, kind, description, min_guests, max_guests, price_resident_kes, active)
select id, 'Park entry (hike & crater rim walk)', 'day_pass'::pass_kind, 'KWS daily conservation fee per person (24h): EA citizen adult KES 500, child KES 250; Kenya resident adult KES 675, child KES 350; non-resident adult USD 50, child USD 25; African citizen adult USD 20, child USD 10. Vehicle fees extra. Paid cashless via KWSPay/eCitizen. KWS fees under Legal Notice 160 of 2025 (in force 1 Oct 2025); a High Court conservatory order of 2 Oct 2025 (KTF petition) suspended them, no final ruling found, and KWSPay still charges these rates as of Dec 2026. | Sources: https://kws.go.ke/park/mt-longonot-national-park;https://www.openstreetmap.org/way/132315065;https://kenyalaw.org/akn/ke/act/ln/2025/160/eng@2025-09-22;https://www.standardmedia.co.ke/business/crime-and-justice/article/2001530987/court-bars-kws-from-charging-new-conservation-rates', 1, 1, 50000, false
from venues v where slug = 'mount-longonot-national-park'
  and not exists (select 1 from passes p where p.venue_id = v.id and p.title = 'Park entry (hike & crater rim walk)');

insert into venues (name, slug, region_slug, description, geo, address, status, vibes, budget, road_notes, best_season, gate_phone)
values ('Lake Nakuru National Park', 'lake-nakuru-national-park', 'rift', 'A 188 km² KWS park around a semi-alkaline lake, Kenya''s first government rhino sanctuary, with about 450 bird species and Makalia Falls.',
        st_point(36.0858972, -0.3924804)::geography, 'Main Gate 4 km from Nakuru City; also Lanet and Nderit gates off the A104, Nakuru County', 'draft', '{family,adventure}'::text[],
        'under_3k'::budget_tier, 'KWS: 156 km north-west of Nairobi on the A104; Main Gate 4 km from Nakuru City, also Lanet and Nderit gates; gates 6:00 AM–6:00 PM.', null, '0728 355267')
on conflict (slug) do nothing;
insert into passes (venue_id, title, kind, description, min_guests, max_guests, price_resident_kes, active)
select id, 'Park entry (self-drive game drive)', 'day_pass'::pass_kind, 'KWS daily conservation fee per person (24h), Premium park: EA citizen adult KES 1,500, child KES 750; Kenya resident adult KES 2,025, child KES 1,050; non-resident adult USD 90, child USD 45; African citizen adult USD 50, child USD 25. Vehicle fees extra. KWS fees under Legal Notice 160 of 2025 (in force 1 Oct 2025); a High Court conservatory order of 2 Oct 2025 (KTF petition) suspended them, no final ruling found, and KWSPay still charges these rates as of Dec 2026. | Sources: https://kws.go.ke/park/lake-nakuru-national-park;https://www.openstreetmap.org/way/83903601;https://kenyalaw.org/akn/ke/act/ln/2025/160/eng@2025-09-22;https://www.standardmedia.co.ke/business/crime-and-justice/article/2001530987/court-bars-kws-from-charging-new-conservation-rates', 1, 1, 150000, false
from venues v where slug = 'lake-nakuru-national-park'
  and not exists (select 1 from passes p where p.venue_id = v.id and p.title = 'Park entry (self-drive game drive)');

insert into venues (name, slug, region_slug, description, geo, address, status, vibes, budget, road_notes, best_season, gate_phone)
values ('Lake Elementaita Wildlife Sanctuary', 'lake-elementaita-wildlife-sanctuary', 'rift', 'A KWS wildlife sanctuary and Ramsar site on an alkaline Rift Valley lake that is Kenya''s only Great White Pelican breeding site, with hot springs and hiking trails.',
        st_point(36.2616916, -0.4520084)::geography, 'Pelican Gate, Old Nairobi Road, Gilgil, Nakuru County (also Maji Moto Gate); off the A104', 'draft', '{family,adventure}'::text[],
        'under_3k'::budget_tier, 'KWS: about 120 km north of Nairobi, 40 km north of Naivasha, 45 km south of Nakuru via the A104; gates 6:00 AM–6:00 PM.', null, '0800 597 000')
on conflict (slug) do nothing;
insert into passes (venue_id, title, kind, description, min_guests, max_guests, price_resident_kes, active)
select id, 'Sanctuary entry (birding, hiking, cycling)', 'day_pass'::pass_kind, 'KWS daily conservation fee per person (24h), Scenic category: EA citizen adult KES 500, child KES 250; Kenya resident adult KES 675, child KES 350; non-resident adult USD 50, child USD 25; African citizen adult USD 20, child USD 10. Vehicle fees, cycling and guides extra. KWS fees under Legal Notice 160 of 2025 (in force 1 Oct 2025); a High Court conservatory order of 2 Oct 2025 (KTF petition) suspended them, no final ruling found, and KWSPay still charges these rates as of Dec 2026. | Sources: https://kws.go.ke/park/lake-elementaita-wildlife-sanctuary;https://www.openstreetmap.org/node/14401414359;https://kenyalaw.org/akn/ke/act/ln/2025/160/eng@2025-09-22;https://www.standardmedia.co.ke/business/crime-and-justice/article/2001530987/court-bars-kws-from-charging-new-conservation-rates', 1, 1, 50000, false
from venues v where slug = 'lake-elementaita-wildlife-sanctuary'
  and not exists (select 1 from passes p where p.venue_id = v.id and p.title = 'Sanctuary entry (birding, hiking, cycling)');

insert into venues (name, slug, region_slug, description, geo, address, status, vibes, budget, road_notes, best_season, gate_phone)
values ('Kariandusi Prehistoric Site', 'kariandusi-prehistoric-site', 'rift', 'A National Museums of Kenya Lower Palaeolithic site discovered by Louis Leakey in 1928, showing Acheulean hand-axes along trails to the excavated riverbed.',
        st_point(36.2838847, -0.4514038)::geography, 'Old Gilgil–Nakuru Road (Nairobi–Nakuru highway), Gilgil, Nakuru County', 'draft', '{culture,family}'::text[],
        'under_3k'::budget_tier, 'NMK: on the Nairobi–Nakuru highway; free on-site parking; open daily 8:30 AM–5:30 PM (page also lists 6:00 PM).', 'Dry season, June–October (NMK visitor tip)', '+254 720 390 697')
on conflict (slug) do nothing;
insert into passes (venue_id, title, kind, description, min_guests, max_guests, price_resident_kes, active)
select id, 'Museum & site admission', 'day_pass'::pass_kind, 'NMK admission per person (LN 246 of 2026): Kenya/EA citizen adult KES 200, child KES 100; resident/rest of Africa adult USD 6, child USD 3; foreigner adult USD 8, child USD 4. eCitizen payment only, no cash on site. | Sources: https://nmk.go.ke/kariandusi-prehistoric-site;https://kenyalaw.org/akn/ke/act/ln/2026/246/eng@2026-11-19;https://www.openstreetmap.org/way/295491016', 1, 1, 20000, false
from venues v where slug = 'kariandusi-prehistoric-site'
  and not exists (select 1 from passes p where p.venue_id = v.id and p.title = 'Museum & site admission');

insert into venues (name, slug, region_slug, description, geo, address, status, vibes, budget, road_notes, best_season, gate_phone)
values ('Hyrax Hill Prehistoric Site', 'hyrax-hill-prehistoric-site', 'rift', 'A National Museums of Kenya archaeological site, discovered in 1926, with Neolithic burial mounds, stone enclosures, bao game rocks and views over Lake Nakuru.',
        st_point(36.1055853, -0.279374)::geography, 'Nairobi–Nakuru Highway, Nakuru East, Nakuru', 'draft', '{culture,family}'::text[],
        'under_3k'::budget_tier, 'NMK: along the Nairobi–Nakuru highway, reachable by private or public transport; open daily 8:30 AM–6:00 PM.', null, null)
on conflict (slug) do nothing;
insert into passes (venue_id, title, kind, description, min_guests, max_guests, price_resident_kes, active)
select id, 'Museum & site admission', 'day_pass'::pass_kind, 'Per LN 246 of 2026 (in force 19 Nov 2026), Hyrax Hill: citizen adult KES 200, child KES 100; resident adult USD 6, child USD 3; foreigner adult USD 8, child USD 4. NOTE: the NMK site page still shows the older rate of citizen adult KES 100, child KES 50 (non-resident EA KES 400, outside EA KES 500). Grounds hire KES 15,000. | Sources: https://nmk.go.ke/hyrax-hill-prehistoric-site;https://kenyalaw.org/akn/ke/act/ln/2026/246/eng@2026-11-19;https://www.openstreetmap.org/node/2388448118', 1, 1, 20000, false
from venues v where slug = 'hyrax-hill-prehistoric-site'
  and not exists (select 1 from passes p where p.venue_id = v.id and p.title = 'Museum & site admission');
