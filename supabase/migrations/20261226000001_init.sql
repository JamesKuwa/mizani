-- Mizani — initial schema
-- Money: integer minor units (KES cents / USD cents). Times: timestamptz (display in Africa/Nairobi).

create extension if not exists postgis with schema extensions;
create extension if not exists pgcrypto with schema extensions;

-- ───────────── Enums ─────────────
create type user_role        as enum ('traveler','venue_manager','gate_scanner','corporate_admin','admin');
create type resident_status  as enum ('unverified','pending','verified','rejected');
create type venue_status     as enum ('draft','pending_review','live','suspended');
create type road_viability   as enum ('saloon','suv','four_by_four');
create type budget_tier      as enum ('under_3k','3k_10k','luxury');
create type pass_kind        as enum ('day_pass','night_stay','weekend','activity','bundle');
create type price_tier       as enum ('resident','non_resident');
create type booking_status   as enum ('held','collecting','confirmed','redeemed','expired','cancelled');
create type payment_mode     as enum ('solo','split','chama','corporate');
create type payment_status   as enum ('initiated','pending','success','failed','cancelled','timeout');
create type group_type       as enum ('chama','company');
create type group_role       as enum ('owner','treasurer','member');
create type addon_kind       as enum ('audio_guide','corridor_map','other');
create type refund_status    as enum ('queued','processing','paid','failed');
create type payout_status    as enum ('pending','processing','paid','failed');

-- ───────────── People ─────────────
create table profiles (
  id               uuid primary key references auth.users(id) on delete cascade,
  full_name        text,
  phone            text unique,                 -- E.164, e.g. +2547XXXXXXXX
  role             user_role not null default 'traveler',
  resident_status  resident_status not null default 'unverified',
  home_city        text default 'nairobi',
  fcm_token        text,
  created_at       timestamptz not null default now()
);

create table resident_verifications (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references profiles(id) on delete cascade,
  doc_type      text not null check (doc_type in ('national_id','eac_passport','alien_id')),
  storage_path  text,                           -- private bucket; deleted after decision
  status        resident_status not null default 'pending',
  reviewed_by   uuid references profiles(id),
  reviewed_at   timestamptz,
  created_at    timestamptz not null default now()
);

-- ───────────── Places ─────────────
create table origin_cities (
  slug  text primary key,                       -- nairobi, mombasa, nakuru, kisumu
  name  text not null,
  geo   geography(point,4326) not null
);

create table regions (
  slug  text primary key,                       -- central, rift, coast, nairobi
  name  text not null
);

create table venues (
  id                 uuid primary key default gen_random_uuid(),
  name               text not null,
  slug               text unique not null,
  region_slug        text not null references regions(slug),
  description        text,
  geo                geography(point,4326) not null,
  address            text,
  status             venue_status not null default 'draft',
  vibes              text[] not null default '{}',   -- romantic, family, group_villa, workation, adventure, culture
  budget             budget_tier not null,
  road               road_viability not null default 'saloon',
  road_notes         text,                            -- last-mile description
  signal_safaricom   smallint check (signal_safaricom between 0 and 5),
  signal_airtel      smallint check (signal_airtel between 0 and 5),
  parking_notes      text,
  best_season        text,
  gate_phone         text,
  emergency_phone    text,
  commission_bps     int not null default 1500 check (commission_bps between 0 and 5000),
  payout_method      text check (payout_method in ('mpesa_b2c','bank')),
  payout_account     text,                            -- phone or bank ref (venue managers only)
  offline_map_bbox   numeric[4],                      -- minLng,minLat,maxLng,maxLat for Mapbox offline region
  created_at         timestamptz not null default now()
);
create index venues_geo_idx on venues using gist (geo);
create index venues_region_idx on venues (region_slug) where status = 'live';

create table venue_drive_times (
  venue_id     uuid references venues(id) on delete cascade,
  origin_slug  text references origin_cities(slug),
  minutes      int not null check (minutes > 0),
  primary key (venue_id, origin_slug)
);

create table venue_staff (
  venue_id  uuid references venues(id) on delete cascade,
  user_id   uuid references profiles(id) on delete cascade,
  role      user_role not null check (role in ('venue_manager','gate_scanner')),
  primary key (venue_id, user_id)
);

create table scanner_devices (
  id           uuid primary key default gen_random_uuid(),
  venue_id     uuid not null references venues(id) on delete cascade,
  label        text not null,
  device_hash  text not null unique,             -- hash of device-bound key
  pin_hash     text not null,                    -- crypt(pin, gen_salt('bf'))
  active       boolean not null default true,
  created_at   timestamptz not null default now()
);

create table media (
  id           uuid primary key default gen_random_uuid(),
  venue_id     uuid not null references venues(id) on delete cascade,
  kind         text not null check (kind in ('reel','photo','thumbnail')),
  r2_key       text not null,
  duration_s   numeric,
  bytes        int,
  sort_order   int not null default 0,
  created_at   timestamptz not null default now()
);

-- ───────────── Passes & inventory ─────────────
create table passes (
  id                    uuid primary key default gen_random_uuid(),
  venue_id              uuid not null references venues(id) on delete cascade,
  title                 text not null,
  kind                  pass_kind not null,
  description           text,
  min_guests            int not null default 1,
  max_guests            int not null default 2,
  price_resident_kes    bigint not null check (price_resident_kes >= 0),   -- cents, per pass
  price_nonres_usd      bigint check (price_nonres_usd >= 0),             -- cents, null = residents only
  includes_gate_fees    boolean not null default false,
  includes_meals        boolean not null default false,
  includes_activities   boolean not null default false,
  inclusions            text[] not null default '{}',
  exclusions            text[] not null default '{}',
  group_eligible        boolean not null default false,                  -- allows split/chama
  active                boolean not null default true,
  created_at            timestamptz not null default now()
);

-- one row per pass per date: how many can still be sold
create table pass_inventory (
  pass_id     uuid references passes(id) on delete cascade,
  visit_date  date not null,
  capacity    int not null check (capacity >= 0),
  held        int not null default 0 check (held >= 0),
  sold        int not null default 0 check (sold >= 0),
  primary key (pass_id, visit_date),
  check (held + sold <= capacity)
);

create table addons (
  id           uuid primary key default gen_random_uuid(),
  kind         addon_kind not null,
  title        text not null,
  region_slug  text references regions(slug),
  venue_id     uuid references venues(id),
  price_kes    bigint not null check (price_kes >= 0),
  r2_key       text,                       -- audio pack zip / map pack
  geofences    jsonb,                      -- [{lat,lng,radius_m,track}]
  active       boolean not null default true
);

-- ───────────── Thursday Drop ─────────────
create table flash_drops (
  id          uuid primary key default gen_random_uuid(),
  title       text not null,
  release_at  timestamptz not null,       -- default Thu 12:00 EAT
  ends_at     timestamptz not null,
  notified    boolean not null default false,
  created_at  timestamptz not null default now(),
  check (ends_at > release_at)
);

create table flash_drop_items (
  drop_id       uuid references flash_drops(id) on delete cascade,
  pass_id       uuid references passes(id) on delete cascade,
  visit_date    date not null,
  discount_bps  int not null check (discount_bps between 500 and 6000),
  quantity      int not null check (quantity > 0),
  claimed       int not null default 0 check (claimed >= 0),
  featured      boolean not null default false,
  primary key (drop_id, pass_id, visit_date),
  check (claimed <= quantity)
);

-- ───────────── Groups (chama & company) ─────────────
create table groups (
  id          uuid primary key default gen_random_uuid(),
  type        group_type not null,
  name        text not null,
  kra_pin     text,                         -- companies, for invoices
  created_by  uuid not null references profiles(id),
  created_at  timestamptz not null default now()
);

create table group_members (
  group_id  uuid references groups(id) on delete cascade,
  user_id   uuid references profiles(id) on delete cascade,
  role      group_role not null default 'member',
  primary key (group_id, user_id)
);

-- ───────────── Bookings ─────────────
create table bookings (
  id               uuid primary key default gen_random_uuid(),
  short_code       text unique not null default upper(substr(encode(gen_random_bytes(6),'hex'),1,8)),
  user_id          uuid not null references profiles(id),
  group_id         uuid references groups(id),
  pass_id          uuid not null references passes(id),
  venue_id         uuid not null references venues(id),
  visit_date       date not null,
  guests           int not null check (guests > 0),
  quantity         int not null default 1 check (quantity > 0),
  tier             price_tier not null,
  mode             payment_mode not null default 'solo',
  status           booking_status not null default 'held',
  drop_id          uuid references flash_drops(id),
  subtotal_kes     bigint not null,          -- passes after discount, in KES cents
  addons_kes       bigint not null default 0,
  fees_kes         bigint not null default 0,
  total_kes        bigint not null,
  paid_kes         bigint not null default 0,
  commission_kes   bigint not null default 0,
  holder_name      text,
  hold_expires_at  timestamptz,
  confirmed_at     timestamptz,
  created_at       timestamptz not null default now()
);
create index bookings_user_idx on bookings (user_id);
create index bookings_venue_date_idx on bookings (venue_id, visit_date);
create index bookings_hold_idx on bookings (hold_expires_at) where status in ('held','collecting');

create table booking_addons (
  booking_id  uuid references bookings(id) on delete cascade,
  addon_id    uuid references addons(id),
  price_kes   bigint not null,
  primary key (booking_id, addon_id)
);

create table split_groups (
  id           uuid primary key default gen_random_uuid(),
  booking_id   uuid unique not null references bookings(id) on delete cascade,
  share_code   text unique not null default lower(substr(encode(gen_random_bytes(8),'hex'),1,10)),
  target_kes   bigint not null,
  fee_bps      int not null default 500,
  members_only boolean not null default false,   -- chama: only group members may pay
  deadline     timestamptz not null,
  created_at   timestamptz not null default now()
);

create table split_contributors (
  id            uuid primary key default gen_random_uuid(),
  split_id      uuid not null references split_groups(id) on delete cascade,
  phone         text not null,
  name          text,
  user_id       uuid references profiles(id),
  share_kes     bigint not null check (share_kes > 0),   -- excl. fee
  fee_kes       bigint not null default 0,
  paid_kes      bigint not null default 0,
  paid_at       timestamptz,
  unique (split_id, phone)
);

-- ───────────── Payments ─────────────
create table payments (
  id                   uuid primary key default gen_random_uuid(),
  booking_id           uuid not null references bookings(id),
  contributor_id       uuid references split_contributors(id),
  phone                text not null,
  amount_kes           bigint not null check (amount_kes > 0),
  idempotency_key      text unique not null,
  status               payment_status not null default 'initiated',
  merchant_request_id  text,
  checkout_request_id  text unique,
  mpesa_receipt        text unique,
  result_code          int,
  result_desc          text,
  raw_callback         jsonb,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now()
);

create table refunds (
  id          uuid primary key default gen_random_uuid(),
  payment_id  uuid not null references payments(id),
  amount_kes  bigint not null,
  reason      text,
  status      refund_status not null default 'queued',
  created_at  timestamptz not null default now()
);

-- ───────────── Redemption & payouts ─────────────
create table redemptions (
  id            uuid primary key default gen_random_uuid(),
  booking_id    uuid unique not null references bookings(id),
  device_id     uuid references scanner_devices(id),
  scanned_at    timestamptz not null,           -- time on scanner (offline)
  synced_at     timestamptz not null default now(),
  conflict      boolean not null default false
);

create table payouts (
  id            uuid primary key default gen_random_uuid(),
  venue_id      uuid not null references venues(id),
  period_start  date not null,
  period_end    date not null,
  gross_kes     bigint not null,
  commission_kes bigint not null,
  net_kes       bigint not null,
  status        payout_status not null default 'pending',
  reference     text,
  created_at    timestamptz not null default now()
);

create table fx_rates (
  day        date primary key,
  usd_kes    numeric(10,4) not null            -- 1 USD = x KES
);

-- ───────────── Helpers ─────────────
create or replace function is_admin() returns boolean language sql stable security definer set search_path = public as
$$ select exists (select 1 from profiles where id = auth.uid() and role = 'admin') $$;

create or replace function is_venue_staff(v uuid) returns boolean language sql stable security definer set search_path = public as
$$ select exists (select 1 from venue_staff where venue_id = v and user_id = auth.uid()) $$;

create or replace function is_group_member(g uuid) returns boolean language sql stable security definer set search_path = public as
$$ select exists (select 1 from group_members where group_id = g and user_id = auth.uid()) $$;

-- auto-create profile on signup
create or replace function handle_new_user() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into profiles (id, full_name) values (new.id, new.raw_user_meta_data->>'full_name')
  on conflict do nothing;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function handle_new_user();
