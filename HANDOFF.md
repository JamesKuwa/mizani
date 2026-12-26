# Mizani — Handoff

_Last updated: 2026-12-26 (Step 3)_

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
  - User TODO: Google provider in Supabase + redirect URL `ke.mizani.app://login-callback`; MAPBOX_TOKEN; R2 bucket + repo variable MEDIA_BASE_URL.

## Next — Step 4: Next.js web (`web/`, Cloudflare Pages)
1. `/split/[code]`: reads `get_split_public`, lists shares, phone field → `mpesa-stk` with `{share_code, contributor_id, phone}`; live progress.
2. `/merchant`: venue manager login (email+password+TOTP), passes & per-date inventory editor, bookings list, propose drop items, register scanner devices (`register_scanner_device`).
3. `/scan`: PWA (service worker, html5-qrcode), device id + PIN → `scanner-sync` bootstrap; verify Ed25519 QR offline with cached public key; queue redemptions; sync.
4. `/corporate`: company/chama groups, members, group bookings, invoices with KRA PIN.
5. `/admin`: approve venues, resident verifications, payouts, drops.
Also: app polish (Mapbox offline region, audio packs, FCM topic subscribe, Drift), release signing keystore.

## Then
- Step 5: seed real venues, end-to-end test, launch checklist (see SPEC §14).

## Prompt to continue in another tool
> You are continuing the Mizani repo. Read `docs/SPEC.md` and `HANDOFF.md` first. Implement the next unchecked step exactly as listed under "Next", following the spec (Supabase, Ed25519 vouchers, money in integer KES cents, Africa/Nairobi time). Work on a new branch `step-N-<name>`, open a draft PR, and update HANDOFF.md (Done / Next / this prompt) before pushing.
