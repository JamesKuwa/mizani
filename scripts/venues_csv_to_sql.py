#!/usr/bin/env python3
"""Convert a reviewed venues/batchN.csv into an idempotent migration that inserts
venues as status='draft' with one pass each (price in KES cents, per person/pass as
published). No inventory is created: capacity comes from the venue when it signs.
Usage: python3 scripts/venues_csv_to_sql.py venues/batch1.csv > supabase/migrations/<ts>_venues_batch1.sql"""
import csv, sys

def q(v):
    return "null" if v in (None, "") else "'" + v.replace("'", "''") + "'"

rows = list(csv.DictReader(open(sys.argv[1], newline="")))
out = [f"-- Draft venues imported from {sys.argv[1]} (reviewed by owner). Hidden until each venue confirms listing, rates and footage."]
# Reference rows the venues depend on (also in seed.sql; idempotent so migrations run before seed).
out.append("""insert into origin_cities (slug, name, geo) values
 ('nairobi','Nairobi', st_point(36.8219,-1.2921)::geography),
 ('mombasa','Mombasa', st_point(39.6682,-4.0435)::geography)
on conflict (slug) do nothing;
insert into regions (slug, name) values
 ('nairobi','Nairobi & Karen/Ngong'), ('central','Central Kenya'),
 ('rift','Rift Valley'), ('coast','Coast')
on conflict (slug) do nothing;""")
for r in rows:
    if not r['published_price_kes'] or not r['budget']:
        print(f"skip {r['slug']}: no verified published price", file=sys.stderr); continue
    vibes = "{" + ",".join(v.strip() for v in r["vibes"].split(";") if v.strip()) + "}"
    notes = r["road_notes"]
    out.append(f"""
insert into venues (name, slug, region_slug, description, geo, address, status, vibes, budget, road_notes, best_season, gate_phone)
values ({q(r['name'])}, {q(r['slug'])}, {q(r['region_slug'])}, {q(r['description'])},
        st_point({float(r['lng'])}, {float(r['lat'])})::geography, {q(r['address'])}, 'draft', '{vibes}'::text[],
        {q(r['budget'])}::budget_tier, {q(notes)}, {q(r['best_season'])}, {q(r['phone'])})
on conflict (slug) do nothing;""")
    if r["drive_minutes_estimate"]:
        out.append(f"""insert into venue_drive_times (venue_id, origin_slug, minutes)
select id, {q(r['origin_slug'])}, {int(r['drive_minutes_estimate'])} from venues where slug = {q(r['slug'])}
on conflict do nothing;""")
    if r["published_price_kes"]:
        cents = int(round(float(r["published_price_kes"]) * 100))
        desc = r["price_basis"] + " | Sources: " + r["source_urls"]
        out.append(f"""insert into passes (venue_id, title, kind, description, min_guests, max_guests, price_resident_kes, active)
select id, {q(r['pass_title'])}, {q(r['pass_kind'])}::pass_kind, {q(desc)}, 1, 1, {cents}, false
from venues v where slug = {q(r['slug'])}
  and not exists (select 1 from passes p where p.venue_id = v.id and p.title = {q(r['pass_title'])});""")
print("\n".join(out))
