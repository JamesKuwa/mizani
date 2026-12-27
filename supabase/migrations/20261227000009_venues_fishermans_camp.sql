-- Draft venues imported from venues/batch2.csv (Fisherman''s Camp, priced 2026-12-27) (reviewed by owner). Hidden until each venue confirms listing, rates and footage.
insert into origin_cities (slug, name, geo) values
 ('nairobi','Nairobi', st_point(36.8219,-1.2921)::geography),
 ('mombasa','Mombasa', st_point(39.6682,-4.0435)::geography)
on conflict (slug) do nothing;
insert into regions (slug, name) values
 ('nairobi','Nairobi & Karen/Ngong'), ('central','Central Kenya'),
 ('rift','Rift Valley'), ('coast','Coast')
on conflict (slug) do nothing;

insert into venues (name, slug, region_slug, description, geo, address, status, vibes, budget, road_notes, best_season, gate_phone)
values ('Fisherman''s Camp', 'fishermans-camp-naivasha', 'rift', 'One of Lake Naivasha''s earliest lakeshore campsites, with camping under acacias, bandas and Kasuku Cottage, a restaurant and bar, and an electric fence keeping hippos out of the camping area.',
        st_point(36.3358327, -0.8260767)::geography, 'Moi South Lake Road, Naivasha, Kenya', 'draft', '{adventure,group_villa}'::text[],
        'under_3k'::budget_tier, 'On the tarmacked Moi South Lake Road (Daily Nation, 2021).', null, '+254726870590')
on conflict (slug) do nothing;
insert into passes (venue_id, title, kind, description, min_guests, max_guests, price_resident_kes, active)
select id, 'Lakeshore camping, own gear', 'night_stay'::pass_kind, 'per person per night, camping with own gear, from the camp''s 2026 rate card as published by its booking agent; tent hire 500, blanket 100, mattress 150; hired-tent packages 2,800 (2 people) to 12,500 (10); bandas 2,500 pp Sun-Thu or 4,500-17,000 per banda Fri/Sat/holidays; cottage 3,000 pp Sun-Thu or 11,000 Fri/Sat; meals not included. Touring Insights (Dec 2026) cites the official site at KES 800 adult / 400 child (3-12); official site fishermanscamp.com was down (502) on 2026-12-27, so confirm with the camp. | Sources: https://nation.africa/kenya/life-and-style/lifestyle/a-return-to-the-fisherman-s-camp-3393022;https://www.openstreetmap.org/way/248899720;https://africanspicesafaris.com/tour/fishermans-camp-naivasha;https://touringinsights.com/fisherman-s-camp-naivasha-prices', 1, 1, 90000, false
from venues v where slug = 'fishermans-camp-naivasha'
  and not exists (select 1 from passes p where p.venue_id = v.id and p.title = 'Lakeshore camping, own gear');
