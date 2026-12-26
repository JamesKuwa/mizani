# Mizani — Handoff

_Last updated: 2026-12-26 (Step 1)_

## Done
- **Step 1 — Spec & database** (branch `step-1-spec-database`)
  - `docs/SPEC.md`: product + engineering spec (roles, regions incl. coast, screens, pricing, Daraja, booking state machine, split-pay & chama, Ed25519 offline vouchers, Thursday Drop, auth, stack, build order).
  - `supabase/migrations/…001_init.sql`: all tables (profiles, resident verification, cities/regions, venues + drive times, staff, scanner devices, media, passes, per-date inventory, add-ons, flash drops, groups/chamas, bookings, split groups/contributors, payments, refunds, redemptions, payouts, fx rates).
  - `…002_booking_functions.sql`: `create_booking` (row-locked inventory, flash-drop claim, pricing incl. USD→KES), `open_split`, `apply_payment_success` (idempotent), `expire_holds` (cron), `redeem_booking`.
  - `…003_rls.sql`: RLS on every table, role helpers, public `get_split_public(code)`, `feed_venues` view, private `resident-docs` bucket.
  - `supabase/seed.sql`: 3 sample venues (Central, Rift, Coast), passes, 30 days inventory, 2 add-ons.
  - CI: `.github/workflows/db.yml` boots Supabase and applies migrations + seed.

## Next — Step 2: Edge Functions (Deno/TypeScript, `supabase/functions/`)
1. `mpesa-stk` — validate booking/contributor, +254 phone, idempotency key, Daraja OAuth + STK Push, insert `payments`.
2. `mpesa-callback` — parse Daraja callback, mark failed/timeout or call `apply_payment_success`; then if confirmed, call voucher signing.
3. `voucher-sign` — Ed25519 sign `{v,b,p,ve,d,g,n,x}`; return token; expose `/voucher-public-key`.
4. `scanner-sync` — verify device id + PIN session, batch-call `redeem_booking`.
5. `drop-release` — cron at Thu 12:00 EAT: send FCM to all tokens, set `notified`.
6. Secrets: `DARAJA_CONSUMER_KEY`, `DARAJA_CONSUMER_SECRET`, `DARAJA_SHORTCODE`, `DARAJA_PASSKEY`, `DARAJA_ENV=sandbox`, `VOUCHER_ED25519_PRIVATE_KEY`, `FCM_SERVICE_ACCOUNT`.

## Then
- Step 3: Flutter app (`mobile/`) + GitHub Actions APK build.
- Step 4: Next.js web (`web/`): `/split/[code]`, `/merchant`, `/corporate`, `/scan` PWA, `/admin`.
- Step 5: seed real venues, end-to-end test, launch checklist (see SPEC §14).

## Prompt to continue in another tool
> You are continuing the Mizani repo. Read `docs/SPEC.md` and `HANDOFF.md` first. Implement the next unchecked step exactly as listed under "Next", following the spec (Supabase, Ed25519 vouchers, money in integer KES cents, Africa/Nairobi time). Work on a new branch `step-N-<name>`, open a draft PR, and update HANDOFF.md (Done / Next / this prompt) before pushing.
