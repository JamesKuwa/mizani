-- Draft venues imported from venues/batch1.csv (reviewed by owner). Hidden until each venue confirms listing, rates and footage.
insert into origin_cities (slug, name, geo) values
 ('nairobi','Nairobi', st_point(36.8219,-1.2921)::geography),
 ('mombasa','Mombasa', st_point(39.6682,-4.0435)::geography)
on conflict (slug) do nothing;
insert into regions (slug, name) values
 ('nairobi','Nairobi & Karen/Ngong'), ('central','Central Kenya'),
 ('rift','Rift Valley'), ('coast','Coast')
on conflict (slug) do nothing;

insert into venues (name, slug, region_slug, description, geo, address, status, vibes, budget, road_notes, best_season, gate_phone)
values ('Kiambethu Tea Farm', 'kiambethu-tea-farm', 'central', 'Family-run tea farm in Limuru offering an 11am tour with tea talk, tea-field visit, indigenous forest walk with colobus monkeys and a three-course buffet lunch, Thursday to Sunday.',
        st_point(36.6837386, -1.1167946)::geography, 'PO Box 41-00217, Limuru, Kenya (what3words ///tousle.stored.revise)', 'draft', '{family,culture,romantic}'::text[],
        '3k_10k'::budget_tier, 'Farm FAQ says easiest by car; matatu 116 to Kenchic Stop on Girls School Road then boda boda up the hill.', null, '+254729290894')
on conflict (slug) do nothing;
insert into passes (venue_id, title, kind, description, min_guests, max_guests, price_resident_kes, active)
select id, 'Tea Tour & Lunch', 'day_pass'::pass_kind, 'per person, all-inclusive tea tour + forest walk + 3-course lunch; children 12 and under half price, 4 and under free; tours Thu-Sun 11am, advance booking essential | Sources: https://www.kiambethufarm.com/tours;https://www.kiambethufarm.com/faqs', 1, 1, 510000, false
from venues v where slug = 'kiambethu-tea-farm'
  and not exists (select 1 from passes p where p.venue_id = v.id and p.title = 'Tea Tour & Lunch');

insert into venues (name, slug, region_slug, description, geo, address, status, vibes, budget, road_notes, best_season, gate_phone)
values ('Paradise Lost', 'paradise-lost', 'central', 'Former coffee farm on Kiambu Road with caves behind a waterfall, a lake and picnic grounds, offering boating, horse riding, grill rental and camping.',
        st_point(36.828459, -1.188409)::geography, 'Kiambu Road, Kiambu, Kenya', 'draft', '{family,adventure,group_villa}'::text[],
        'under_3k'::budget_tier, null, null, '+254110055555')
on conflict (slug) do nothing;
insert into passes (venue_id, title, kind, description, min_guests, max_guests, price_resident_kes, active)
select id, 'Gate Entry (Resident Adult)', 'day_pass'::pass_kind, 'per resident adult, gate entry; children KES 350; parking KES 200; non-residents USD 15 adult / USD 8 child; entry after 6pm KES 1,300; camping extra KES 1,000 pp/night; activities charged separately | Sources: https://www.paradiselostke.com/camp.html;https://www.showcaves.com/english/ke/showcaves/ParadiseLost.html', 1, 1, 53000, false
from venues v where slug = 'paradise-lost'
  and not exists (select 1 from passes p where p.venue_id = v.id and p.title = 'Gate Entry (Resident Adult)');

insert into venues (name, slug, region_slug, description, geo, address, status, vibes, budget, road_notes, best_season, gate_phone)
values ('Brackenhurst Botanic Garden & Forest', 'brackenhurst-botanic-garden-forest', 'central', 'Conference and retreat centre in Limuru set in restored indigenous forest with trails where colobus monkeys and over 180 bird species are resident, plus the public Muna Tree Café.',
        st_point(36.6749825, -1.1209839)::geography, 'Limuru-Banana Road, Limuru, Kiambu, Kenya', 'draft', '{family,workation,romantic}'::text[],
        'under_3k'::budget_tier, null, null, '+254724256721')
on conflict (slug) do nothing;
insert into passes (venue_id, title, kind, description, min_guests, max_guests, price_resident_kes, active)
select id, 'Forest visit', 'day_pass'::pass_kind, 'per adult, forest visit charge (children KES 100); published in a July 2022 blog post, may have changed; meals extra | Sources: https://brackenhurst.com/forest-bathing-at-brackenhurst/;https://brackenhurst.com/brackenhurst-contact-us/;https://www.openstreetmap.org/way/404880395', 1, 1, 20000, false
from venues v where slug = 'brackenhurst-botanic-garden-forest'
  and not exists (select 1 from passes p where p.venue_id = v.id and p.title = 'Forest visit');

insert into venues (name, slug, region_slug, description, geo, address, status, vibes, budget, road_notes, best_season, gate_phone)
values ('Teagoni Tea Farm', 'teagoni-tea-farm', 'central', 'Woman-owned, Kenyan-owned 15-acre tea farm in Tigoni offering an 11am-2pm tour with guided tea-field walk, traditional tea-making class, tea tasting and picnic lunch.',
        st_point(36.6841875, -1.1061875)::geography, 'VMVM+GM, Riara Ridge, Limuru, Kiambu, Kenya', 'draft', '{family,culture,group_villa}'::text[],
        '3k_10k'::budget_tier, null, null, '+254716631653')
on conflict (slug) do nothing;
insert into passes (venue_id, title, kind, description, min_guests, max_guests, price_resident_kes, active)
select id, 'Tea Tour (Residents)', 'day_pass'::pass_kind, 'per resident adult, tea farm walk + tea-making class + tasting + picnic lunch; under 12 KES 2,500, under 5 free; non-residents USD 45 (under 12 USD 25); minimum 4 adults per tour; 50% deposit 24h ahead | Sources: https://teagoniteafarm.com/;Plus code 6GCRVMVM+GM from teagoniteafarm.com', 1, 1, 450000, false
from venues v where slug = 'teagoni-tea-farm'
  and not exists (select 1 from passes p where p.venue_id = v.id and p.title = 'Tea Tour (Residents)');

insert into venues (name, slug, region_slug, description, geo, address, status, vibes, budget, road_notes, best_season, gate_phone)
values ('Gathoni Park Farm', 'gathoni-park-farm', 'central', 'Farm in Tigoni offering a guided tea farm experience with orthodox tea-making and tasting, plus a sensory garden, organic greenhouse and farm-animal interaction.',
        st_point(36.6604833, -1.1396722)::geography, 'Tigoni, Limuru (accessed via Limuru Road, Nairobi-Nakuru highway or Tigoni-Banana road)', 'draft', '{family,culture}'::text[],
        'under_3k'::budget_tier, null, null, '+254715299525')
on conflict (slug) do nothing;
insert into passes (venue_id, title, kind, description, min_guests, max_guests, price_resident_kes, active)
select id, 'Farm Tour (Residents)', 'activity'::pass_kind, 'per resident adult, farm tour; teenagers KES 1,000, children KES 600; non-residents KES 2,500 adult / 1,500 teen / 1,000 child | Sources: https://gathonifarm.com/farm-tours/;https://gathonifarm.com/contact-us/;https://www.openstreetmap.org/node/6251561021', 1, 1, 180000, false
from venues v where slug = 'gathoni-park-farm'
  and not exists (select 1 from passes p where p.venue_id = v.id and p.title = 'Farm Tour (Residents)');

insert into venues (name, slug, region_slug, description, geo, address, status, vibes, budget, road_notes, best_season, gate_phone)
values ('Giraffe Centre', 'giraffe-centre', 'nairobi', 'The Giraffe Centre is an environmental conservation centre run by the African Fund for Endangered Wildlife and home to the Rothschild giraffe, where visitors can see and feed giraffes up close.',
        st_point(36.7461, -1.37612)::geography, null, 'draft', '{family,culture}'::text[],
        'under_3k'::budget_tier, null, null, null)
on conflict (slug) do nothing;
insert into venue_drive_times (venue_id, origin_slug, minutes)
select id, 'nairobi', 40 from venues where slug = 'giraffe-centre'
on conflict do nothing;
insert into passes (venue_id, title, kind, description, min_guests, max_guests, price_resident_kes, active)
select id, 'Giraffe Centre day entry', 'day_pass'::pass_kind, 'per resident adult entry (residents = citizens or work-permit holders of EAC countries); resident child 3-12 KES 200; non-resident adult KES 1,500, child KES 750; under-3s free | Sources: https://giraffecentre.org/;https://en.wikipedia.org/wiki/Giraffe_Centre', 1, 1, 40000, false
from venues v where slug = 'giraffe-centre'
  and not exists (select 1 from passes p where p.venue_id = v.id and p.title = 'Giraffe Centre day entry');

insert into venues (name, slug, region_slug, description, geo, address, status, vibes, budget, road_notes, best_season, gate_phone)
values ('Karen Blixen Museum', 'karen-blixen-museum', 'nairobi', 'The Karen Blixen Museum is the restored 1912 farmhouse of Danish author Karen Blixen at the foot of the Ngong Hills, run by the National Museums of Kenya with gardens, a nature trail and continuous guided tours.',
        st_point(36.7125, -1.3519)::geography, 'Karen, Nairobi', 'draft', '{culture,romantic}'::text[],
        'under_3k'::budget_tier, null, null, '0746725300')
on conflict (slug) do nothing;
insert into passes (venue_id, title, kind, description, min_guests, max_guests, price_resident_kes, active)
select id, 'Karen Blixen Museum admission', 'day_pass'::pass_kind, 'per adult Kenya/East African citizen admission (from 7 May 2026); child KES 300; residents & rest of Africa USD 9 adult / USD 6 child; foreigners outside Africa USD 17 / USD 8; payment via eCitizen | Sources: https://www.museums.or.ke/karen-blixen/;https://museums.or.ke/wp-content/uploads/2026/04/Revision-of-NMK-admission-fees-2026-Website.pdf;https://en.wikipedia.org/w/api.php?action=query&prop=coordinates&titles=Karen_Blixen_Museum,_Kenya', 1, 1, 55000, false
from venues v where slug = 'karen-blixen-museum'
  and not exists (select 1 from passes p where p.venue_id = v.id and p.title = 'Karen Blixen Museum admission');

insert into venues (name, slug, region_slug, description, geo, address, status, vibes, budget, road_notes, best_season, gate_phone)
values ('Oloolua Nature Trail', 'oloolua-nature-trail', 'nairobi', 'Oloolua Nature Trail runs 5 km and 10 km loops through the 618-hectare Oloolua Forest in Karen to a waterfall, a bamboo grove and the 37 m Mau Mau caves, with picnic and camping sites.',
        st_point(36.712118, -1.3598815)::geography, 'Kenya Institute of Primate Research (KIPRE) grounds, Karen, Nairobi', 'draft', '{adventure,family}'::text[],
        'under_3k'::budget_tier, null, 'Jun-Oct and Jan-Feb (dry season, per official site); Mar-May and Nov-Dec waterfall fullest', null)
on conflict (slug) do nothing;
insert into passes (venue_id, title, kind, description, min_guests, max_guests, price_resident_kes, active)
select id, 'Oloolua Nature Trail day visit', 'day_pass'::pass_kind, 'per adult Kenyan citizen day visit; citizen child KES 100; East African residents KES 400/200; non-residents KES 600/300; paid on KIPRE eCitizen | Sources: https://olooluatrail.kipre.go.ke/;https://www.openstreetmap.org/node/5361482491', 1, 1, 20000, false
from venues v where slug = 'oloolua-nature-trail'
  and not exists (select 1 from passes p where p.venue_id = v.id and p.title = 'Oloolua Nature Trail day visit');

insert into venues (name, slug, region_slug, description, geo, address, status, vibes, budget, road_notes, best_season, gate_phone)
values ('Ngong Hills Forest', 'ngong-hills-forest', 'nairobi', 'Ngong Hills Forest is a 3,077.6 ha Kenya Forest Service reserve about 25 km from Nairobi offering hiking, picnics, camping and views of the Rift Valley and the wind turbines, with KFS rangers required for hikes to the peaks.',
        st_point(36.633, -1.4)::geography, 'Ngong Hills Forest Station, Ngong entry point near Ngong Town (alt. Corner Baridi entry near Kiserian), Kajiado County', 'draft', '{adventure,group_villa}'::text[],
        'under_3k'::budget_tier, 'KFS: matatu 111 to Ngong town then ~2 km to entry point; taxi from city centre approx KES 2,000', null, '0797480784')
on conflict (slug) do nothing;
insert into passes (venue_id, title, kind, description, min_guests, max_guests, price_resident_kes, active)
select id, 'Ngong Hills Forest recreational day access', 'day_pass'::pass_kind, 'per adult Kenya/EAC citizen per day, exclusive of VAT (KFS national forest rate); Kenyan residents KES 400; non-residents KES 600; child 50/100/150; camping KES 650 per adult per night; ranger escort fee not published by KFS | Sources: https://www.kenyaforestservice.org/ngong-hills-forest;https://www.kenyaforestservice.org/fees-charges;https://en.wikipedia.org/wiki/Ngong_Hills', 1, 1, 20000, false
from venues v where slug = 'ngong-hills-forest'
  and not exists (select 1 from passes p where p.venue_id = v.id and p.title = 'Ngong Hills Forest recreational day access');

insert into venues (name, slug, region_slug, description, geo, address, status, vibes, budget, road_notes, best_season, gate_phone)
values ('Sheldrick Wildlife Trust Nairobi Nursery', 'sheldrick-wildlife-trust-nairobi-nursery', 'nairobi', 'The Sheldrick Wildlife Trust Nairobi Nursery holds a booked public visit daily from 11am to 12 noon (except 25 December) where a senior Keeper introduces orphaned elephants during their milk feed and mud bath.',
        st_point(36.7741, -1.37664)::geography, 'Nairobi National Park, via KWS Mbagathi (Workshop) Gate, Magadi Road', 'draft', '{family,culture}'::text[],
        'under_3k'::budget_tier, 'Taxi/Uber drop at KWS gate unless driver/vehicle park fees paid; SWT shuttle runs 10:15-11:30', 'Year-round; muddy in rainy season (Mar-Apr, Oct-Dec) per SWT', null)
on conflict (slug) do nothing;
insert into passes (venue_id, title, kind, description, min_guests, max_guests, price_resident_kes, active)
select id, '11am public Nursery visit', 'activity'::pass_kind, 'minimum entry donation per Kenya-resident adult (12+, proof of residency), cash on the day; resident child KES 500; others USD 20 adult / USD 5 child; separate KWS Nairobi National Park entry fee required; in-person adoption from USD 50/yr; advance email booking only | Sources: https://www.sheldrickwildlifetrust.org/nursery-visit;https://en.wikipedia.org/w/api.php?action=query&prop=coordinates&titles=David_Sheldrick_Wildlife_Trust', 1, 1, 200000, false
from venues v where slug = 'sheldrick-wildlife-trust-nairobi-nursery'
  and not exists (select 1 from passes p where p.venue_id = v.id and p.title = '11am public Nursery visit');
