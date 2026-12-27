-- Mizani reference data. No venues here: real venues are researched, imported as
-- status='draft', and go live only after the venue confirms listing, rates and footage.
insert into origin_cities (slug, name, geo) values
 ('nairobi','Nairobi', st_point(36.8219,-1.2921)::geography),
 ('mombasa','Mombasa', st_point(39.6682,-4.0435)::geography)
on conflict (slug) do nothing;

insert into regions (slug, name) values
 ('nairobi','Nairobi & Karen/Ngong'), ('central','Central Kenya'),
 ('rift','Rift Valley'), ('coast','Coast')
on conflict (slug) do nothing;

insert into fx_rates (day, usd_kes) values (current_date, 129.0000);
