# Mizani — Handoff

_Last updated: 2026-12-27 (Step 4: /split, /scan, /merchant, /corporate done)_

## Done
- **Step 1 — Spec & database** (branch `step-1-spec-database`)
  - `docs/SPEC.md`: product + engineering spec (roles, regions incl. coast, screens, pricing, Daraja, booking state machine, split-pay & chama, Ed25519 offline vouchers, Thursday Drop, auth, stack, build order).
  - `supabase/migrations/…001_init.sql`: all tables (profiles, resident verification, cities/regions, venues + drive times, staff, scanner devices, media, passes, per-date inventory, add-ons, flash drops, groups/chamas, bookings, split groups/contributors, payments, refunds, redemptions, payouts, fx rates).
  - `…002_booking_functions.sql`: `create_booking` (row-locked inventory, flash-drop claim, pricing incl. USD→KES), `open_split`, `apply_payment_success` (idempotent), `expire_holds` (cron), `redeem_booking`.
  - `…003_rls.sql`: RLS on every table, role helpers, public `get_split_public(code)`, `feed_venues` view, private `resident-docs` bucket.
  - `supabase/seed.sql`: 3 sample venues (Central, Rift, Coast), passes, 30 days inventory, 2 add-ons.
  - CI: `.github/workflows/db.yml` boots Supabase and applies migrations + seed.

- **Step 2 — Edge Functions** (branch `step-2-edge-functions`, PR #2 stacked on #1)
  - `mpesa-stk`, `mpesa-callback` (token-protected), `voucher` (Ed25519 sign + public key), `scanner-sync` (device+PIN, bootstrap + batch redeem), `drop-release` (FCM topic `thursday-drop`).
  - Migrations 004 (scanner register/verify, bcrypt PIN) and 005 (pg_cron expire-holds every minute).
  - `supabase/tests/booking_flow.sql`: hold→pay→confirm→redeem, double scan, oversell, 4-way split + 5% fee, public split page, hold expiry. Runs in CI.
  - `deploy.yml`: on push to main → db push, generates function secrets once (callback token, cron secret, voucher keys), sets Daraja secrets from repo secrets, deploys functions to project `kbtrfoztvcaaaknpniyt`.
  - Repo secrets needed: SUPABASE_ACCESS_TOKEN, SUPABASE_DB_PASSWORD (added), DARAJA_CONSUMER_KEY, DARAJA_CONSUMER_SECRET, DARAJA_PASSKEY (sandbox, from developer.safaricom.co.ke).

- **Deployed**: steps 1–2 merged to main and live on Supabase project `kbtrfoztvcaaaknpniyt` (deploy.yml green). Daraja sandbox secrets set. Live DB has no venues yet (seed is local only).
- **Step 3 — Flutter Android app** (branch `step-3-flutter-app`, draft PR #7)
  - `mobile/lib`: Discover reels + filters, Venue (KES/USD toggle, ground truth), Checkout (STK + poll, split link), Trip Wallet (Ed25519 verify offline, QR + backup code), Weekend Drop countdown, Google/email sign-in.
  - Platform folders generated in CI (`flutter create` + `tool/patch_android.py`: applicationId `ke.mizani.app`, INTERNET, deep link `ke.mizani.app://login-callback`).
  - `android.yml` builds split-per-ABI release APKs (arm64 ≈ 19.8 MB), artifact `mizani-apk`. Debug-signed for sideloading.
  - 2026-12-27: Mapbox wired in (flutter_map + Mapbox raster tiles, `MAPBOX_TOKEN` secret passed via --dart-define). Venue page map + Directions; Trip Wallet saves an offline pack per pass (Directions API route from Nairobi/Mombasa + ~450 tiles) — `lib/services/offline_map.dart`, `lib/widgets/venue_map.dart`. Caveat: before launch, check Mapbox ToS on caching raster tiles; switch to mapbox_maps_flutter offline regions if needed.
  - v0.2.0+2 APK build PASSED (run 52051761710, artifact `mizani-apk`, 19.3 MB zip).
  - 2026-12-27: sample venues removed. Migration `20261227000006_remove_sample_venues.sql` deletes the 3 `sample-*` venues + linked bookings/payments/passes/inventory/drive times and the 2 fictional add-ons. `seed.sql` now holds only origin cities, regions, fx. Booking tests use `supabase/tests/fixtures.sql` (TEST venues, loaded inside the test transaction and rolled back). `seed-samples.yml` replaced by `db-push-live.yml` (pushes pending migrations from non-main branches to the live project, no seed).
  - 2026-12-27: release signing wired. `android.yml` writes `android/key.properties` + `upload-keystore.jks` from repo secrets ANDROID_KEYSTORE_BASE64, ANDROID_KEYSTORE_PASSWORD (+ optional ANDROID_KEY_PASSWORD, ANDROID_KEY_ALIAS, default `upload`); `tool/patch_android.py` then switches the release build to that key. Without the secrets the APK stays debug-signed. OWNER: create the key once with `keytool -genkey -v -keystore upload-keystore.jks -keyalg RSA -keysize 2048 -validity 10000 -alias upload`, keep it backed up (Play needs the same key forever), then add `base64 -w0 upload-keystore.jks` and the password as repo secrets.
  - 2026-12-27: Drift offline cache (v0.3.0+3). `lib/services/cache.dart` keeps the last good feed (per filter), venue pages and My Bookings in SQLite (`mizani_cache`, raw `kv` table, no codegen); `Api.feed`, `Api.venue`, `Api.myBookings` are network-first with cache fallback.
  - 2026-12-27: Supabase CLI pinned to 3.8.0 in all workflows (setup-cli "latest" hit GitHub API rate limits).
  - 2026-12-27: Audio packs (v0.4.0+4). Migration `20261227000012_audio_packs.sql` adds `my_audio_packs()` (entitled = add-on on a confirmed booking via booking_addons from web checkout, or bundled: price 0 for the venue/region; owner or group members). Edge Function `audio-pack` re-checks entitlement as the caller and returns a 15-min signed R2 URL (needs repo secrets R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY + variable R2_BUCKET; deploy.yml passes them; function deploys on next push to main). App: `lib/services/audio_packs.dart` downloads + unzips into app docs during Wallet.sync; `lib/widgets/audio_pack_player.dart` plays offline with just_audio on the pass screen. Zip format + rules in `docs/AUDIO_PACKS.md`. No audio rows exist yet: only real recordings get uploaded. Tests for entitlement added to booking_flow.sql.
  - Done by user: Google provider in Supabase, MAPBOX_TOKEN. Still TODO: R2 bucket + repo variable MEDIA_BASE_URL.

## Real venues (user decision 2026-12-27: NO sample venues; research our own real venues, step by step, batches of 10)
- Replace the samples: delete the 3 `sample-*` venues (and their passes, inventory, addons, drive times) from the live DB via a migration, and strip them from `supabase/seed.sql` (keep origin cities, regions, fx).
- Write CSVs to `venues/batchN.csv`; columns: name,slug,region_slug,origin_slug,drive_minutes_estimate,lat,lng,address,description,vibes,budget,road,road_notes,best_season,pass_title,pass_kind,published_price_kes,price_basis,phone,website,source_urls,confidence.
- Never invent facts; prices only as the venue publishes them, with source URL. User reviews each batch, then an importer loads them with `status='draft'` (hidden until the venue signs).
- Batches: 1 Tigoni/Limuru/Kiambu/Karen/Ngong · 2 Naivasha/Rift (`venues/batch2.csv`: approved 2026-12-27, 9 imported as drafts via migration 008; Fisherman's Camp priced at KES 900 camping (2026 rate card via its booking agent; official site down) and imported via migration 009; KWS fees per LN 160/2025 are under a High Court conservatory order but still charged on KWSPay, recheck before go-live; importer now skips rows without a verified price) · 3 Nanyuki/Machakos/Magadi/Thika (`venues/batch3.csv`: 9 imported as drafts via migration 010 on 2026-12-27; no Lake Magadi venue publishes a price yet; Fourteen Falls has no official fee; MCK Lukenya climbing dropped (members' guests only); Blue Post and Maanzoni prices are per room) · 4 Coast (`venues/batch4.csv`: 10 imported as drafts via migration 011 on 2026-12-27; Colobus Conservation price from a 2026 agent guide, official site no longer lists fees; Kaya Kinondo and Bombolulu have no official price). Batch 1: `venues/batch1.csv` (10 venues) written 2026-12-27, APPROVED by James 2026-12-27 and imported via migration `20261227000007_venues_batch1.sql` (generated by `scripts/venues_csv_to_sql.py`): venues status='draft', one pass each with price in KES cents, pass active=false, no inventory (capacity comes from the venue). `road` uses the schema default (saloon) and is UNVERIFIED for these drafts. All 10 have coordinates (OSM nodes or the venue's plus code).

## Step 4 — Next.js web (branch `step-4-web`, stacked on step-3-flutter-app)
- 2026-12-27: `web/` scaffolded: Next.js 15 static export (`output: 'export'`, trailingSlash) for Cloudflare Pages free tier. `/split/<code>` served by `public/_redirects` → `/split/` and read client-side; it reads `get_split_public`, refreshes every 5 s, and each unpaid share has a phone field → `mpesa-stk` `{share_code, contributor_id, phone}` with an Idempotency-Key. Money via `lib/format.ts` (KES cents, Africa/Nairobi). `.github/workflows/web.yml` builds with the anon key from the Supabase CLI and deploys with wrangler only when repo secrets CLOUDFLARE_API_TOKEN + CLOUDFLARE_ACCOUNT_ID exist (Pages project `mizani`, matches the app's WEB_BASE_URL https://mizani.pages.dev).
- 2026-12-27: `/scan` offline gate scanner PWA. `lib/scanner.ts`: device ID + PIN → `scanner-sync` bootstrap caches venue, the voucher PUBLIC key and today+2 days of bookings in localStorage; QR verified offline with @noble/ed25519 (`verifyAsync`, tested against WebCrypto-signed tokens), checks venue, visit date = today in Africa/Nairobi, expiry; double scans blocked locally; redemptions queued and synced every 30 s / on reconnect (server results like already_redeemed shown as conflicts). Backup 8-char code checked against the cache. Camera via html5-qrcode (lazy-loaded). `public/sw.js` caches the shell so /scan/ opens with no signal; `public/manifest.webmanifest` (icons still to add).
- 2026-12-27: migration `20261227000013_merchant_guards.sql` (live): `is_venue_staff()` now requires an aal2 (TOTP) session, so every staff RLS policy and `register_scanner_device` need MFA; `my_staff_venues()` lists a user's venues before MFA; trigger `venues_staff_guard` stops staff changing status, commission_bps, slug or region (admins and server-side jobs unaffected); `pass_inventory` column grants let staff set capacity only (held/sold move only through booking functions). Tests in booking_flow.sql §9.
- 2026-12-27: `/merchant` portal. `lib/auth.tsx`: email + password, set/reset password by email link, TOTP enrol (QR + key) and verify, then aal2. Tabs: Passes & dates (prices, pause/activate, per-date capacity grid with sold/held, bulk capacity), Bookings (next 30 days), Gate scanners (create device with a random 6-digit PIN shown once, enable/disable), Venue details (description, address, gate/emergency phones, road and parking notes, best season). gate_scanner role sees passes + bookings read-only. Staff accounts are created by Mizani (admin adds venue_staff rows); there is no public sign-up. Drop proposals left out: staff can't read unreleased drops under current RLS; add with /admin.
- 2026-12-27: migration `20261227000014_corporate.sql` (live): KRA PIN format check on groups, creator auto-added as owner, `add_group_member_by_email` (existing accounts only; error no_account otherwise), `group_roster`, `group_invoice` (owner/treasurer only; amounts, add-ons, M-Pesa receipts). Tests §10.
- 2026-12-27: `/corporate`. Traveller sign-in (Google or email magic link, `lib/traveller.tsx`). Create company (KRA PIN) or chama groups, roster with add by email / remove / treasurer role, group bookings list, printable booking invoice (`?invoice=<id>`, print to PDF). Seller block reads NEXT_PUBLIC_SELLER_NAME / _KRA_PIN / _ADDRESS build vars and says "Seller registration pending" until set; invoice is labelled "not an eTIMS tax invoice". Group bookings themselves are made in the app (chama/corporate modes); a web booking flow comes with web checkout. OWNER: add the web origin (https://mizani.pages.dev/**) to Supabase Auth → URL Configuration → Redirect URLs so Google/magic-link return to the web.

## Next — rest of Step 4
1. `/split/[code]`: DONE (see above).
2. `/merchant`: DONE (see above) except proposing drop items (needs a way for staff to see upcoming drops; do with /admin).
3. `/scan`: DONE (see above). Add app icons to the manifest.
4. `/corporate`: DONE (see above).
5. `/admin`: approve venues, resident verifications, payouts, drops.
Also: app polish (Mapbox offline region, audio packs, FCM topic subscribe, Drift), release signing keystore.

## Then
- Step 5: seed real venues, end-to-end test, launch checklist (see SPEC §14).

## Prompt to continue in another tool
> You are continuing Mizani, a Kenyan travel and experience marketplace: a 15-second verified video feed, resident and non-resident pricing, M-Pesa STK and group split-pay (chama and corporate), an offline Trip Wallet (signed QR, cached route), Thursday Weekend Drops, a merchant portal and an offline gate scanner. Origins are Nairobi and Mombasa from day 1.
>
> Repo: github.com/JamesKuwa/mizani (private). Read docs/SPEC.md and HANDOFF.md first.
> Stack: Flutter (Android first, APK under 30 MB), Supabase free tier (Postgres, PostGIS, RLS, Edge Functions; project ref kbtrfoztvcaaaknpniyt), Next.js on Cloudflare Pages, Mapbox, Cloudflare R2, Daraja M-Pesa, Africa's Talking SMS later.
> Rules: money in integer KES cents, Africa/Nairobi time, Ed25519 signed vouchers (scanners hold only the public key), atomic Postgres row locks (no Redis). Google and email magic-link auth; phone captured at checkout. No fictional data.
>
> THE FIVE STAGES
> 1. Spec + schema: DONE (PR #1).
> 2. Edge functions: DONE (PRs #2 to #6, deployed).
> 3. Flutter app: IN PROGRESS (branch step-3-flutter-app, draft PR #7). Done: feed, venue, checkout, split-pay, offline wallet, Weekend Drop, sign-in, Mapbox offline maps; v0.2.0 APK build PASSED; sample venues removed (migration 006, live); real venues imported as status='draft' via scripts/venues_csv_to_sql.py: batch 1 (10, migration 007), batch 2 (10 incl. Fisherman's Camp, migrations 008-009), batch 3 (9, migration 010), batch 4 coast (10, migration 011, live and green). 39 draft venues total. db-push-live.yml applies migrations from non-main branches to the live project.
>    Audio packs done (v0.4.0+4: my_audio_packs() migration 012, audio-pack signed-URL function, offline just_audio player; no audio uploaded yet, real recordings only).
>    Left: FCM topic subscribe (needs Firebase project, package ke.mizani.app, + google-services.json from owner). Drift offline cache done (v0.3.0 APK build passed, CI green, Supabase CLI pinned 3.8.0). Release signing is wired (owner adds keystore secrets).
> 4. Next.js web: IN PROGRESS (branch step-4-web, draft PR stacked on step-3-flutter-app). Done: static-export scaffold for Cloudflare Pages, /split/[code] (live progress, M-Pesa STK per share), /scan (offline PWA, Ed25519 verify with cached public key, queued sync, backup codes), /merchant (email+password+TOTP; aal2 enforced in RLS by migration 013; passes, per-date capacity, bookings, gate devices, venue details), /corporate (company/chama groups, KRA PIN, members by email, group bookings, printable invoices), web.yml (deploys when Cloudflare secrets exist). Left: /admin, web checkout for audio packs.
> 5. Test and launch: NOT STARTED. Daraja sandbox end-to-end tests, production keys, Play Store listing, ODPC and privacy policy.
>
> DO NEXT, IN ORDER
> - Stage 4 pages in order: /admin (incl. adding audio-pack addons), then web checkout for add-ons.
> - FCM topic subscribe once the owner shares google-services.json (CI writes it from a repo secret), then wrap stage 3; then stage 5.
> - Recheck before any venue goes live: KWS fees (LN 160/2025) are under a High Court conservatory order but still charged on KWSPay.
>
> OWNER TASKS (outside the code)
> Add CLOUDFLARE_API_TOKEN + CLOUDFLARE_ACCOUNT_ID repo secrets for web deploys, and add https://mizani.pages.dev/** to Supabase Auth redirect URLs. Create the upload keystore and add its repo secrets; add R2 secrets for audio packs (R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, variable R2_BUCKET); create a Firebase project and share google-services.json. Register the business, Paybill or Till, Daraja production access, ODPC registration, tourism licence, sign and film the first venues, R2 bucket + MEDIA_BASE_URL repo variable. Run split-pay funds through a licensed provider.
>
> WORKFLOW
> Each stage gets a new branch and a draft PR; commit and push after every step. Keep HANDOFF.md current on every push (done, next, this prompt). Mark PRs ready and merge only when the owner agrees. When you near 90% of your usage limit, commit, push, update HANDOFF.md, stop, and hand over a prompt in this format.
