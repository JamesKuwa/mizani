/** Row shapes from our Supabase schema (supabase/migrations). Money: integer cents. */

export type Budget = 'under_3k' | '3k_10k' | 'luxury';
export type Road = 'saloon' | 'suv' | 'four_by_four';
export type Tier = 'resident' | 'non_resident';
export type BookingStatus = 'held' | 'collecting' | 'confirmed' | 'redeemed' | 'expired' | 'cancelled';
export type PaymentStatus = 'initiated' | 'pending' | 'success' | 'failed' | 'cancelled' | 'timeout';

/** feed_venues view: one row per live venue per origin city. */
export type FeedVenue = {
  id: string;
  name: string;
  slug: string;
  region_slug: string;
  vibes: string[];
  budget: Budget;
  road: Road;
  signal_safaricom: number | null;
  signal_airtel: number | null;
  lat: number | null;
  lng: number | null;
  origin_slug: string;
  drive_minutes: number;
  from_price_kes: number | null;
  reel_key: string | null;
  thumb_key: string | null;
};

export type Pass = {
  id: string;
  venue_id: string;
  title: string;
  kind: 'day_pass' | 'night_stay' | 'weekend' | 'activity' | 'bundle';
  description: string | null;
  min_guests: number;
  max_guests: number;
  price_resident_kes: number;
  price_nonres_usd: number | null;
  includes_gate_fees: boolean;
  includes_meals: boolean;
  includes_activities: boolean;
  inclusions: string[];
  exclusions: string[];
  group_eligible: boolean;
  active: boolean;
};

export type Venue = {
  id: string;
  name: string;
  slug: string;
  region_slug: string;
  description: string | null;
  address: string | null;
  vibes: string[];
  budget: Budget;
  road: Road;
  road_notes: string | null;
  signal_safaricom: number | null;
  signal_airtel: number | null;
  parking_notes: string | null;
  best_season: string | null;
  gate_phone: string | null;
  emergency_phone: string | null;
  passes: Pass[];
};

export type InventoryDay = { visit_date: string; capacity: number; held: number; sold: number };

export type Booking = {
  id: string;
  short_code: string;
  status: BookingStatus;
  mode: 'solo' | 'split' | 'chama' | 'corporate';
  tier: Tier;
  visit_date: string;
  venue_id: string;
  pass_id: string;
  guests: number;
  subtotal_kes: number;
  addons_kes: number;
  fees_kes: number;
  total_kes: number;
  paid_kes: number;
  holder_name: string | null;
  hold_expires_at: string | null;
  passes?: { title: string } | null;
  venues?: { name: string; gate_phone: string | null; emergency_phone: string | null; road_notes: string | null } | null;
};

export type DropItem = {
  drop_id: string;
  pass_id: string;
  visit_date: string;
  discount_bps: number;
  quantity: number;
  claimed: number;
  featured: boolean;
  flash_drops: { id: string; title: string; release_at: string; ends_at: string };
  passes: { title: string; price_resident_kes: number; venue_id: string; venues: { name: string; region_slug: string } | null };
};

/** POST /functions/v1/voucher response. */
export type VoucherPayload = { v: 1; b: string; c: string; p: string; ve: string; d: string; g: number; n: string; x: number };
export type Voucher = { token: string; short_code: string; payload: VoucherPayload };

export type Profile = { id: string; full_name: string | null; phone: string | null; resident_status: string };
