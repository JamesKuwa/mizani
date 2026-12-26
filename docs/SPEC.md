# Mizani — Product & Engineering Spec (v1)

> "Discover verified Kenyan getaways in 15-second videos, split the bill with friends via M-Pesa, and unlock offline passes that work even with zero signal."

Mizani (Swahili: *balance, scale*) is an Android-first Kenyan travel & experience marketplace with a mobile-web companion. It is built to run on free tiers and pay-as-you-go Kenyan APIs.

---

## 1. Users & roles

| Role | Where | Can |
|---|---|---|
| `traveler` | Flutter app, web split-pay page | Browse feed, book passes, pay, join split-pay / chama groups, hold Trip Wallet |
| `venue_manager` | Next.js merchant portal | Manage venue, passes, prices, flash inventory, staff, view bookings & payouts |
| `gate_scanner` | PWA scanner (PIN login, bound device) | Verify & redeem vouchers offline for their venue only |
| `corporate_admin` | Next.js corporate portal | Book team retreats, manage company members, download invoices |
| `admin` | Next.js admin | Approve venues, resident badges, payouts, featured drops |

Audience: Nairobi / Mombasa / Nakuru / Kisumu professionals 24–45 (75%), expats & diaspora (25%).

## 2. Regions (multi-city from day 1)

- Origin cities for drive-time filtering: **Nairobi** and **Mombasa** (extendable: Nakuru, Kisumu).
- Regions: Nairobi & Karen/Ngong, Central (Tigoni/Limuru, Kereita, Sagana, Nanyuki), Rift (Naivasha), Coast (Mombasa, Diani, Kilifi, Watamu, Lamu).
- Drive time stored per venue per origin city (`venue_drive_times`) — curated minutes, not computed live (no paid routing API).

## 3. Screens (Flutter app)

1. **Discovery feed** — full-screen vertical 15s MP4 reels (H.264, ≤ 2.5 MB, 720p). Preload next 2 on Wi-Fi, next 1 on mobile data. Filters: origin city, drive time (<1h/<2h/<3h), budget (<3k, 3k–10k, luxury), road viability (saloon / SUV / 4x4), vibe (romantic, family, group villa, workation, adventure, culture).
2. **Destination & pass card** — resident (KES) ⇄ non-resident (USD) toggle; inclusions list (gate fees, meals, activities, explicitly yes/no); ground truth: last-mile road, Safaricom/Airtel signal 0–5, parking security, best season; passes list.
3. **Checkout** — date, guests, add-ons, pay by M-Pesa STK Push. Options: Pay now / Split with friends / Pay with chama.
4. **Trip Wallet** — offline: signed QR voucher, cached last-mile map region, audio pack, contacts.
5. **Thursday Drop** — countdown to Thu 12:00 EAT, live remaining counts.
6. **Profile** — bookings, resident badge, groups.

## 4. Web (Next.js)

- `/split/[code]` — public split-pay & chama contribution page: shows booking, amount owed, phone field → STK Push. Works on any phone browser, no app.
- `/merchant` — venue portal.
- `/corporate` — corporate & chama retreat booking + invoices.
- `/scan` — PWA gate scanner, works offline (service worker), camera via html5-qrcode.
- `/admin`.

## 5. Pricing & money

- Every pass has resident price (KES, cents) and non-resident price (USD, cents). Non-resident M-Pesa payment charged in KES at a stored daily FX rate (`fx_rates`).
- All money stored as integer minor units (`bigint`), never floats.
- Commission per venue 12–18% (`venues.commission_bps`, default 1500 bps).
- Split-pay fee 5% (`500 bps`) added to each contributor's share.
- Add-ons (audio guide, corridor map) are sold on the **web checkout / bundled in the booking**, not as standalone in-app digital purchases (Google Play billing policy risk).

## 6. Payments (Safaricom Daraja)

- STK Push initiated by an Edge Function; every request has an idempotency key (`payments.idempotency_key` unique).
- Callback Edge Function verifies, records `payments.status`, then calls `confirm_booking_payment()`.
- Phone ownership: a completed STK payment proves the payer holds that phone (PIN entered on device) — used as soft verification instead of SMS OTP at MVP.
- Payouts: manual (admin marks paid) at MVP → Daraja B2C when approved.

## 7. Booking state machine

```
held ──pay full──────────────► confirmed ──scan──► redeemed
 │                                 │
 ├─split: collecting ──100%──► confirmed
 │        └─timer expires──► expired (refunds queued)
 └─hold expires (10 min solo / 6 h group)──► expired
confirmed ──cancel──► cancelled (refund per venue policy)
```

Inventory is decremented at **hold** time inside a single Postgres transaction (`SELECT … FOR UPDATE` on `pass_inventory`), and released when a hold expires. No Redis.

## 8. Group split-pay & chama

- Organizer creates booking with `payment_mode = 'split'`; system creates `split_groups` row with share code, target amount, deadline (default 6 h, max 24 h).
- Shares: equal split or custom amounts per contributor; contributors can be invited by phone or join by link.
- When paid total ≥ target → booking confirmed. On expiry → each paid contribution gets a refund row (`refunds`, processed manually/B2C).
- **Chama mode**: a persistent `groups` entity (type `chama` or `company`) with members & roles (`treasurer`, `member`). A chama can book directly (treasurer pays) or open a split collection restricted to members. Companies get KRA PIN on invoices.

## 9. Offline Trip Wallet & voucher security

- Server signs vouchers with **Ed25519** (private key only in Edge Function secrets). Scanners hold only the **public key** → can verify, can't forge.
- Voucher payload (compact JSON, base64url): `{v:1, b:booking_id, p:pass_id, ve:venue_id, d:visit_date, g:guests, n:holder_name, x:expiry_unix}` + `.` + signature.
- Scanner checks signature, venue match, date window, and a local "already redeemed" set; queues redemption; syncs via `redeem_voucher()` when online. Server rejects double redemption (unique `redemptions.booking_id`) and flags conflicts.
- Fallback: 8-char human code (`bookings.short_code`) for USSD/SMS/manual entry.
- Wallet bundle cached in Drift (SQLite, encrypted with key in Android Keystore via flutter_secure_storage).

## 10. Thursday Drop

- `flash_drops` with `release_at` (default Thursday 12:00 EAT), discount, per-pass flash inventory.
- Drop passes invisible before `release_at` (RLS + view). FCM push at release (scheduled Edge Function / cron).
- Featured slots (`flash_drop_items.featured`, paid by venue).

## 11. Auth

- MVP: Supabase Auth — Google sign-in + email magic link. Phone captured at checkout.
- Later: phone OTP via Supabase **Send SMS hook** → WhatsApp OTP or SMS gateway (Africa's Talking / Twilio).
- Long refresh sessions so the wallet opens offline (wallet is local and does not require a live session at all).
- Resident badge: optional ID upload to private storage → admin approval → `profiles.resident_status = 'verified'`. Sensitive data under Kenya Data Protection Act 2019: minimal retention, delete image after decision.
- Venue managers: email + password + TOTP 2FA (Supabase MFA). Gate scanners: venue-issued 6-digit PIN + bound device id (`scanner_devices`).

## 12. Stack

| Layer | Choice |
|---|---|
| Mobile | Flutter (Android first, APK < 30 MB), Drift, flutter_secure_storage, video_player, mapbox_maps_flutter, just_audio, geolocator |
| Web | Next.js (App Router, TS, Tailwind) on Cloudflare Pages (Vercel Hobby is non-commercial) |
| Backend | Supabase: Postgres + PostGIS, Auth, RLS, RPC functions, Edge Functions (Deno/TS), pg_cron |
| Media | Cloudflare R2 (videos, audio, thumbnails) |
| Payments | Safaricom Daraja (STK Push, callbacks; B2C later) |
| Push | Firebase Cloud Messaging |
| APK builds | GitHub Actions |

Free-tier watch-outs: Supabase free projects pause when idle and have DB/storage caps → upgrade to Pro at launch.

## 13. Build order

1. Spec + database (this) ✅
2. Edge Functions: STK Push, callback, split/chama, voucher signing, drop release, hold-expiry cron
3. Flutter app
4. Next.js web: split/chama page, merchant, corporate, scanner PWA, admin
5. Seed data, end-to-end tests, GitHub Actions APK, launch checklist

## 14. Non-code launch checklist

- Register business, get Paybill/Till, apply for Daraja production.
- Check ODPC data controller registration and tourism licensing requirements.
- Sign & film first venues (Tigoni, Limuru, Naivasha, Diani…).
- eTIMS onboarding for platform commission invoices.
