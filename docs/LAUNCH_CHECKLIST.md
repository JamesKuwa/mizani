# Launch checklist

Tick each line with a date and who checked it. Nothing goes live on assumptions.

## Business and legal (owner)
- [ ] Company registered; KRA PIN; set NEXT_PUBLIC_SELLER_NAME / _KRA_PIN / _ADDRESS and NEXT_PUBLIC_SUPPORT_EMAIL
- [ ] ODPC registration as data controller (and processor if applicable); set NEXT_PUBLIC_ODPC_REG_NO
- [ ] Tourism licensing checked with the Tourism Regulatory Authority
- [ ] Split-pay and chama collections run through a licensed provider (no pooled funds held by Mizani)
- [ ] eTIMS onboarding for commission invoices
- [ ] Terms of service written and reviewed by a lawyer; privacy policy reviewed (age rule 18+ confirmed)

## Payments
- [ ] Daraja production app, Paybill or Till, passkey; switch DARAJA_* secrets from sandbox
- [ ] Callback URL reachable and tested with a real KES 1 payment
- [ ] Refund process written down (who, how fast, from which account)

## Venues (each one)
- [ ] Signed agreement; commission agreed
- [ ] Filmed media uploaded to R2; prices taken from the venue's published rate card, with source URL
- [ ] Capacity set per date; gate device created and tested offline at the actual gate
- [ ] KWS fees rechecked if the venue charges park fees (LN 160/2025 is under a High Court conservatory order but still charged on KWSPay)
- [ ] Published from /admin only after all of the above

## Infrastructure
- [ ] Supabase: pg_cron jobs `expire-holds` and `drop-release` scheduled; CRON_SECRET set
- [ ] Supabase Auth redirect URLs include the web origin; Google provider live
- [ ] Cloudflare Pages project `mizani` deploying from main (CLOUDFLARE_* secrets)
- [ ] R2 bucket, `R2_*` secrets, MEDIA_BASE_URL
- [ ] Firebase: GOOGLE_SERVICES_JSON_BASE64 and FCM_SERVICE_ACCOUNT; test push to topic thursday-drop
- [ ] Owner account set to admin and TOTP enrolled

## End-to-end (sandbox, then production)
- [ ] App: sign in, book, M-Pesa, pass in Trip Wallet, airplane mode, pass + map still open
- [ ] Split-pay: open split, two friends pay from /split on phone browsers, booking confirms
- [ ] /book on the web with a paid add-on; audio pack downloads in the app and plays offline
- [ ] Gate: /scan set up, phone offline, scan pass → ADMIT, scan again → STOP, back online → syncs
- [ ] Account deletion from the app and from /account/delete

## Play Store
- See docs/PLAY_STORE.md
