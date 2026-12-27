-- Draft venues imported from venues/batch4.csv (reviewed by owner). Hidden until each venue confirms listing, rates and footage.
insert into origin_cities (slug, name, geo) values
 ('nairobi','Nairobi', st_point(36.8219,-1.2921)::geography),
 ('mombasa','Mombasa', st_point(39.6682,-4.0435)::geography)
on conflict (slug) do nothing;
insert into regions (slug, name) values
 ('nairobi','Nairobi & Karen/Ngong'), ('central','Central Kenya'),
 ('rift','Rift Valley'), ('coast','Coast')
on conflict (slug) do nothing;

insert into venues (name, slug, region_slug, description, geo, address, status, vibes, budget, road_notes, best_season, gate_phone)
values ('Fort Jesus Museum', 'fort-jesus-museum', 'coast', 'Portuguese fort designed by Giovanni Battista Cairati and built in 1593-1596 to protect the port of Mombasa, now a National Museums of Kenya monument and museum.',
        st_point(39.6796406, -4.0626321)::geography, 'Fort Jesus Road, Old Town (Mji wa Kale), Mombasa, Kenya', 'draft', '{culture,family}'::text[],
        'under_3k'::budget_tier, null, null, '+254721308485')
on conflict (slug) do nothing;
insert into passes (venue_id, title, kind, description, min_guests, max_guests, price_resident_kes, active)
select id, 'Museum Entry (Kenya/EA Citizen Adult)', 'day_pass'::pass_kind, 'per Kenya/EA citizen adult, Fort Jesus admission, NMK fees effective 7 May 2026 (Legal Notice 79 of 2025); citizen child KES 300; residents & rest of Africa USD 9 adult / USD 6 child; foreigners outside Africa USD 17 adult / USD 8 child; combined Fort Jesus + Butterfly House ticket KES 650 adult / KES 400 child (USD 12/7 residents, USD 19/9 foreigners); NMK hours 8:30am-5:30pm daily incl. public holidays; pay via nmkpay.ecitizen.go.ke | Sources: https://museums.or.ke/fort-jesus/;https://museums.or.ke/wp-content/uploads/2026/04/Revision-of-NMK-admission-fees-2026-Website.pdf;https://www.openstreetmap.org/way/94444068', 1, 1, 55000, false
from venues v where slug = 'fort-jesus-museum'
  and not exists (select 1 from passes p where p.venue_id = v.id and p.title = 'Museum Entry (Kenya/EA Citizen Adult)');

insert into venues (name, slug, region_slug, description, geo, address, status, vibes, budget, road_notes, best_season, gate_phone)
values ('Gede Ruins', 'gede-ruins', 'coast', 'Ruins of a Swahili town dating to the twelfth century, with mosques, a palace and houses set in 45 acres of indigenous forest, managed by the National Museums of Kenya.',
        st_point(40.0179067, -3.3067514)::geography, 'Old Malindi-Mombasa Road, Gede, Kilifi County, Kenya (16 km south of Malindi)', 'draft', '{culture,family}'::text[],
        'under_3k'::budget_tier, 'NMK: about 90 km north-east of Mombasa and 16 km south of Malindi. Coordinates are the Gede Ruins museum node (OSM).', null, null)
on conflict (slug) do nothing;
insert into passes (venue_id, title, kind, description, min_guests, max_guests, price_resident_kes, active)
select id, 'Site Entry (Kenya/EA Citizen Adult)', 'day_pass'::pass_kind, 'per Kenya/EA citizen adult, Gede Ruins admission, NMK fees effective 7 May 2026 (Legal Notice 79 of 2025); citizen child KES 100; residents & rest of Africa USD 6 adult / USD 3 child; foreigners outside Africa USD 8 adult / USD 4 child; NMK hours 8:30am-5:30pm daily; pay via nmkpay.ecitizen.go.ke | Sources: https://museums.or.ke/gede-museum;https://museums.or.ke/wp-content/uploads/2026/04/Revision-of-NMK-admission-fees-2026-Website.pdf;https://www.openstreetmap.org/node/656556828', 1, 1, 20000, false
from venues v where slug = 'gede-ruins'
  and not exists (select 1 from passes p where p.venue_id = v.id and p.title = 'Site Entry (Kenya/EA Citizen Adult)');

insert into venues (name, slug, region_slug, description, geo, address, status, vibes, budget, road_notes, best_season, gate_phone)
values ('Mnarani Ruins', 'mnarani-ruins', 'coast', 'National Museums of Kenya site above Kilifi Creek with the ruins of a 14th-17th century Swahili settlement, forest nature trails and a reptile rescue park.',
        st_point(39.8439733, -3.639972)::geography, 'Old ferry road, 200 m off the Kilifi Bridge on the Mombasa-Malindi road, opposite Mnarani Club, Kilifi, Kenya', 'draft', '{culture,family}'::text[],
        'under_3k'::budget_tier, 'NMK: 200 m off the Kilifi Bridge; from the Mombasa side turn at Mnarani junction 100 m before the bridge and follow the old ferry road to the abandoned ferry''s southern berth. Coordinates are ''Mnarani National Monument & Snake Park'' (OSM).', null, '+254739977215')
on conflict (slug) do nothing;
insert into passes (venue_id, title, kind, description, min_guests, max_guests, price_resident_kes, active)
select id, 'Site Entry (Kenya/EA Citizen Adult)', 'day_pass'::pass_kind, 'per Kenya/EA citizen adult, Mnarani Ruins admission, NMK fees effective 7 May 2026 (Legal Notice 79 of 2025); citizen child KES 100; residents & rest of Africa USD 6 adult / USD 3 child; foreigners outside Africa USD 8 adult / USD 4 child; not confirmed whether the snake park is included; pay via nmkpay.ecitizen.go.ke | Sources: https://museums.or.ke/mnarani/;https://museums.or.ke/wp-content/uploads/2026/04/Revision-of-NMK-admission-fees-2026-Website.pdf;https://www.openstreetmap.org/node/7020274787', 1, 1, 20000, false
from venues v where slug = 'mnarani-ruins'
  and not exists (select 1 from passes p where p.venue_id = v.id and p.title = 'Site Entry (Kenya/EA Citizen Adult)');

insert into venues (name, slug, region_slug, description, geo, address, status, vibes, budget, road_notes, best_season, gate_phone)
values ('Bamburi Haller Park', 'bamburi-haller-park', 'coast', 'Nature park in a rehabilitated former limestone quarry at Bamburi whose ticket includes giraffe feeding at scheduled times, the butterfly pavilion and botanical garden, and forest trails.',
        st_point(39.7193532, -4.0146517)::geography, 'Bamburi, off Mombasa-Malindi Road, Mombasa, Kenya', 'draft', '{family}'::text[],
        'under_3k'::budget_tier, null, null, '+254702910835')
on conflict (slug) do nothing;
insert into passes (venue_id, title, kind, description, min_guests, max_guests, price_resident_kes, active)
select id, 'Park Entry (Kenya Citizen Adult)', 'day_pass'::pass_kind, 'per Kenya citizen adult, incl. VAT, effective 1 June 2026 (ID required); Kenya citizen child (3-12) KES 500; East African resident adult KES 1,100 / child KES 700; non-East African resident adult KES 3,000 / child KES 1,500; school-group and guided bird-watching rates separate; open daily 8am-5pm, last entry 4:30pm; Bamburi Forest Trails next door is a separate ticket (KES 450 citizen adult) | Sources: https://hallerpark.com/visit-haller-park/;https://hallerpark.com/wp-content/uploads/2026/05/BHP_Rates_2026.pdf;https://hallerpark.com/wp-content/uploads/2026/05/BFT_Rates_2026.pdf;https://www.openstreetmap.org/way/242282587', 1, 1, 100000, false
from venues v where slug = 'bamburi-haller-park'
  and not exists (select 1 from passes p where p.venue_id = v.id and p.title = 'Park Entry (Kenya Citizen Adult)');

insert into venues (name, slug, region_slug, description, geo, address, status, vibes, budget, road_notes, best_season, gate_phone)
values ('Wild Waters Kenya', 'wild-waters-kenya', 'coast', 'Waterpark in Nyali with 15 water slides and activities, a lazy river and a kids'' pool and Tiny Tots Island, open Tuesday to Sunday 10am-6pm.',
        st_point(39.7041352, -4.0396924)::geography, 'Links Road, Nyali, Mombasa, Kenya', 'draft', '{family}'::text[],
        'under_3k'::budget_tier, 'Free on-site parking; matatu towards Nyali from Town, Lights stage or City Mall stage (official FAQ).', null, null)
on conflict (slug) do nothing;
insert into passes (venue_id, title, kind, description, min_guests, max_guests, price_resident_kes, active)
select id, 'Resident Slider Day Admission', 'day_pass'::pass_kind, 'per resident slider (Kenyan citizens and residents, everyone over 2 yrs; same rate for all ages), full-day access to all slides, lazy river and kids'' zones; non-resident slider KES 2,000; non-slider/non-swimmer entry KES 400; under 2 free; lockers KES 200 + KES 500 deposit; food, towels extra; ''prices subject to change''; Mondays open only in school/public holidays | Sources: https://www.wildwaterskenya.com/pricing-hours/;https://www.openstreetmap.org/way/223634107', 1, 1, 180000, false
from venues v where slug = 'wild-waters-kenya'
  and not exists (select 1 from passes p where p.venue_id = v.id and p.title = 'Resident Slider Day Admission');

insert into venues (name, slug, region_slug, description, geo, address, status, vibes, budget, road_notes, best_season, gate_phone)
values ('Colobus Conservation', 'colobus-conservation', 'coast', 'Non-profit primate conservation centre in Diani offering guided primate eco-tours along a nature trail with wild colobus, vervet and Sykes'' monkeys and baboons, Monday to Saturday.',
        st_point(39.5649514, -4.3444108)::geography, 'Diani Beach Road, Diani, Kwale County, Kenya (about 30 km south of the Likoni Ferry)', 'draft', '{family,adventure}'::text[],
        'under_3k'::budget_tier, null, null, '+254711479453')
on conflict (slug) do nothing;
insert into passes (venue_id, title, kind, description, min_guests, max_guests, price_resident_kes, active)
select id, 'Guided Primate Eco-Tour (Kenyan Citizen Adult)', 'activity'::pass_kind, 'per Kenyan citizen adult, guided primate eco-tour; citizen child (7-11) KES 100; Kenya resident adult KES 750 / child KES 350; non-citizen adult KES 1,000 / child KES 500; under 6 free; 12+ charged as adults; cashless payment; closed Sundays. Official site no longer shows fees (old visiting page redirects to home), so rates are from a dated 2026 booking-agent guide (Plentiful Adventures, citing the official visiting page) | Sources: https://www.colobusconservation.org/index.php?Itemid=601&id=181&option=com_content&view=article;https://plentifuladventures.com/blog/visit-colobus-conservation-center-diani;https://www.openstreetmap.org/way/803372536', 1, 1, 25000, false
from venues v where slug = 'colobus-conservation'
  and not exists (select 1 from passes p where p.venue_id = v.id and p.title = 'Guided Primate Eco-Tour (Kenyan Citizen Adult)');

insert into venues (name, slug, region_slug, description, geo, address, status, vibes, budget, road_notes, best_season, gate_phone)
values ('Shimba Hills National Reserve', 'shimba-hills-national-reserve', 'coast', 'KWS-managed coastal rainforest reserve of 192.5 km2 near Kwale, home to Kenya''s last breeding herd of sable antelope, forest elephants and Sheldrick Falls.',
        st_point(39.4417207, -4.1972453)::geography, 'Main Gate, B92, Kwale County, Kenya (via Likoni-Ukunda road, branch off at Kombani junction)', 'draft', '{adventure,family}'::text[],
        'under_3k'::budget_tier, 'KWS: 37 km south of Mombasa via Likoni-Ukunda; branch off at Kombani junction for 19 km to the main gate (31 km from Diani). Gates 6:00-18:00. Coordinates are the Main Gate (OSM).', null, '+254704467855')
on conflict (slug) do nothing;
insert into passes (venue_id, title, kind, description, min_guests, max_guests, price_resident_kes, active)
select id, 'Reserve Entry (East African Citizen Adult)', 'day_pass'::pass_kind, 'per EA citizen adult, daily single entry up to 24h; EA citizen child KES 250; Kenya resident adult KES 675 / child KES 350; non-resident adult USD 50 / child USD 25; African citizen adult USD 20 / child USD 10; camping and Sable bandas extra. KWS fees per Legal Notice 160 of 2025 (in force 1 Oct 2025); under a High Court conservatory order (KTF petition) pending determination, but still the rates published by KWS and charged on KWSPay eCitizen (cashless). | Sources: https://kws.go.ke/park/shimba-hills-national-reserve/;https://www.openstreetmap.org/way/1430194901;https://www.standardmedia.co.ke/business/crime-and-justice/article/2001530987/court-bars-kws-from-charging-new-conservation-rates', 1, 1, 50000, false
from venues v where slug = 'shimba-hills-national-reserve'
  and not exists (select 1 from passes p where p.venue_id = v.id and p.title = 'Reserve Entry (East African Citizen Adult)');

insert into venues (name, slug, region_slug, description, geo, address, status, vibes, budget, road_notes, best_season, gate_phone)
values ('Mombasa Marine National Park & Reserve', 'mombasa-marine-national-park', 'coast', 'KWS marine protected area gazetted in 1986 off Mombasa''s north coast, with a 10 km2 no-take park and 200 km2 reserve protecting coral gardens, used for snorkelling and diving.',
        st_point(39.763263, -3.9896007)::geography, 'Off Nyali/Bamburi beaches, Mombasa (boat access from Serena, Severin, Travellers, Nyali HQ and Voyager gates)', 'draft', '{adventure,family,romantic}'::text[],
        'under_3k'::budget_tier, 'KWS: reached by road from Mombasa CBD then by boat from beach gates at Serena, Severin, Travellers and Voyager hotels or Nyali Gate at park HQ. Coordinates are the marine park centroid (OSM relation).', null, '+254800597000')
on conflict (slug) do nothing;
insert into passes (venue_id, title, kind, description, min_guests, max_guests, price_resident_kes, active)
select id, 'Marine Park Entry (East African Citizen Adult)', 'day_pass'::pass_kind, 'per EA citizen adult, daily entry; EA citizen child KES 250; Kenya resident adult KES 675 / child KES 350; non-resident adult USD 25 / child USD 15; African citizen adult USD 15 / child USD 10; boat/snorkel trip with operators NOT included. KWS fees per Legal Notice 160 of 2025 (in force 1 Oct 2025); under a High Court conservatory order (KTF petition) pending determination, but still the rates published by KWS and charged on KWSPay eCitizen (cashless). | Sources: https://kws.go.ke/park/mombasa-marine-national-park-reserve/;https://www.openstreetmap.org/relation/16113934;https://www.standardmedia.co.ke/business/crime-and-justice/article/2001530987/court-bars-kws-from-charging-new-conservation-rates', 1, 1, 50000, false
from venues v where slug = 'mombasa-marine-national-park'
  and not exists (select 1 from passes p where p.venue_id = v.id and p.title = 'Marine Park Entry (East African Citizen Adult)');

insert into venues (name, slug, region_slug, description, geo, address, status, vibes, budget, road_notes, best_season, gate_phone)
values ('Kisite-Mpunguti Marine National Park', 'kisite-mpunguti-marine-national-park', 'coast', 'KWS marine park near the Tanzania border made up of Kisite Island and the Mpunguti islands with coral reefs, known for dolphins, snorkelling and diving.',
        st_point(39.3641413, -4.7135682)::geography, 'Off Shimoni, Kwale County, Kenya (boats from Shimoni; near Wasini Island)', 'draft', '{adventure,family,romantic}'::text[],
        'under_3k'::budget_tier, 'KWS: 90 km from Mombasa (about 100 km by road); the park lies 11 km off the coast at Shimoni and 8 km north of the Tanzanian border. Coordinates are the Kisite park centroid (OSM relation), at sea.', null, '+254800597000')
on conflict (slug) do nothing;
insert into passes (venue_id, title, kind, description, min_guests, max_guests, price_resident_kes, active)
select id, 'Marine Park Entry (East African Citizen Adult)', 'day_pass'::pass_kind, 'per EA citizen adult, daily entry; EA citizen child KES 250; Kenya resident adult KES 675 / child KES 350; non-resident adult USD 25 / child USD 15; African citizen adult USD 15 / child USD 10; dhow/boat excursion from Shimoni NOT included. KWS fees per Legal Notice 160 of 2025 (in force 1 Oct 2025); under a High Court conservatory order (KTF petition) pending determination, but still the rates published by KWS and charged on KWSPay eCitizen (cashless). | Sources: https://kws.go.ke/park/kisite-mpunguti-marine-national-park-reserve;https://www.openstreetmap.org/relation/16113933;https://www.standardmedia.co.ke/business/crime-and-justice/article/2001530987/court-bars-kws-from-charging-new-conservation-rates', 1, 1, 50000, false
from venues v where slug = 'kisite-mpunguti-marine-national-park'
  and not exists (select 1 from passes p where p.venue_id = v.id and p.title = 'Marine Park Entry (East African Citizen Adult)');

insert into venues (name, slug, region_slug, description, geo, address, status, vibes, budget, road_notes, best_season, gate_phone)
values ('Watamu Marine National Park & Reserve', 'watamu-marine-national-park', 'coast', 'KWS marine protected area gazetted in 1968 with a 10 km2 no-take park and a reserve including Mida Creek, known for coral gardens, sea turtles and seasonal humpback whales.',
        st_point(39.9663294, -3.3609935)::geography, 'Watamu, Kilifi County, Kenya (11 km off the Mombasa-Malindi road at Gede)', 'draft', '{adventure,family,romantic}'::text[],
        'under_3k'::budget_tier, 'KWS: about 120 km north of Mombasa and 28 km south of Malindi; at Gede turn towards the ocean, Watamu is 11 km from the main road. Coordinates are the marine park centroid (OSM relation).', null, '+254800597000')
on conflict (slug) do nothing;
insert into passes (venue_id, title, kind, description, min_guests, max_guests, price_resident_kes, active)
select id, 'Marine Park Entry (East African Citizen Adult)', 'day_pass'::pass_kind, 'per EA citizen adult, daily entry; EA citizen child KES 250; Kenya resident adult KES 675 / child KES 350; non-resident adult USD 25 / child USD 15; African citizen adult USD 15 / child USD 10; boat/snorkel trip NOT included. KWS fees per Legal Notice 160 of 2025 (in force 1 Oct 2025); under a High Court conservatory order (KTF petition) pending determination, but still the rates published by KWS and charged on KWSPay eCitizen (cashless). | Sources: https://kws.go.ke/park/watamu-marine-national-park/;https://www.openstreetmap.org/relation/16113938;https://www.standardmedia.co.ke/business/crime-and-justice/article/2001530987/court-bars-kws-from-charging-new-conservation-rates', 1, 1, 50000, false
from venues v where slug = 'watamu-marine-national-park'
  and not exists (select 1 from passes p where p.venue_id = v.id and p.title = 'Marine Park Entry (East African Citizen Adult)');
