# Mizani — Handoff

_Last updated: 2026-12-26 (Step 2)_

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

## Next — Step 3: Flutter Android app (`mobile/`)
1. Scaffold Flutter app (package `ke.mizani.app`), supabase_flutter, Google sign-in + email magic link.
2. Feed: vertical PageView of `feed_venues` reels (video_player, preload next 1–2), filters (origin Nairobi/Mombasa, drive time, budget, road, vibe).
3. Venue page with resident/non-resident toggle, inclusions, ground truth, passes.
4. Checkout → `create_booking` RPC → `mpesa-stk` → poll payment → success. Split: `open_split` + share link `/split/<code>`.
5. Trip Wallet: fetch `voucher`, store in Drift + secure storage, show QR (qr_flutter) + short code offline; verify signature locally.
6. Thursday Drop tab with countdown, FCM topic subscribe.
7. GitHub Actions workflow builds release APK (split-per-abi, <30 MB) and uploads artifact.

## Then
- Step 4: Next.js web (`web/`): `/split/[code]`, `/merchant`, `/corporate`, `/scan` PWA, `/admin`.
- Step 5: seed real venues, end-to-end test, launch checklist (see SPEC §14).

## Prompt to continue in another tool
> You are continuing the Mizani repo. Read `docs/SPEC.md` and `HANDOFF.md` first. Implement the next unchecked step exactly as listed under "Next", following the spec (Supabase, Ed25519 vouchers, money in integer KES cents, Africa/Nairobi time). Work on a new branch `step-N-<name>`, open a draft PR, and update HANDOFF.md (Done / Next / this prompt) before pushing.
