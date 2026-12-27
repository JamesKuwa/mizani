# Google Play listing (Mizani, `ke.mizani.app`)

Everything here is read from the code as of v0.6.0+6. Re-check it whenever a dependency or
permission changes. Do not add claims the product doesn't back up (no invented venues, ratings or prices).

## Store listing
- **App name:** Mizani
- **Short description (≤80):** Verified Kenyan getaways. Pay by M-Pesa, split with friends, passes work offline.
- **Full description (draft):**
  Plan a weekend outside Nairobi or Mombasa without the guesswork. Every venue on Mizani is
  signed directly and filmed by us, with real prices and road and signal notes.
  • Book day passes, night stays and weekends, priced for residents and non-residents
  • Pay with M-Pesa, or split the bill: each friend pays their share from a link, no app needed
  • Chama and company bookings with invoices
  • Your pass, map and road notes work with no signal at the gate
  • Thursday Weekend Drop: limited deals released every Thursday at noon
- **Category:** Travel & Local. **Contact email:** the support email (owner).
- **Privacy policy URL:** `<web origin>/privacy/`
- **Account deletion URL:** `<web origin>/account/delete/`
- **Screenshots:** from a real device with real, signed venues only (2 to 8 phone screenshots,
  plus a 1024×500 feature graphic). None until the first venues sign.

## App access (for review)
Sign-in is required to book. Give reviewers a test account (email magic link won't work for them):
create a Google test account or an email + password user in Supabase, and state that M-Pesa
runs in Daraja sandbox for that account if production isn't live yet.

## Content rating (IARC questionnaire)
Travel booking; no violence, sexual content, gambling, drugs, or user-to-user chat. User-generated
content: none (names in split-pay are shared only with that split's members). Expected: Everyone / 3+.
Target audience: 18+ (owner to confirm; matches /privacy).

## Data safety form
Data is encrypted in transit: **Yes**. Users can request deletion: **Yes** (in app and on the web).

| Data type | Collected | Shared | Purpose | Optional |
|---|---|---|---|---|
| Name | Yes | Yes, with the booked venue | App functionality, account management | Required for booking |
| Email address | Yes | No | Account management | Required |
| Phone number | Yes | Yes, with Safaricom (payment) | App functionality (payments) | Required to pay |
| Purchase history | Yes | Yes, with the booked venue | App functionality | Required |
| Photos (ID image for resident rate) | Yes | No | Fraud prevention (resident pricing) | Optional; deleted after review |
| Device or other IDs (FCM token) | Yes | No | App functionality (notifications) | Optional |
| Location | **No** (no location permission; maps use venue coordinates) | | | |
| App activity, analytics, ads | **No** | | | |

Service providers that process data on Mizani's behalf (Supabase, Cloudflare, Google Firebase,
Mapbox) count as processors, not "sharing", under Play's definitions.

## Payments policy
- Physical/real-world services (venue passes) are paid by M-Pesa in the app: allowed.
- Audio packs are digital goods: they are **never sold in the app** and the app **does not link** to
  buy them. They are bundled free or bought on the website.

## Release steps
1. Repo secrets set: keystore (ANDROID_KEYSTORE_BASE64, ANDROID_KEYSTORE_PASSWORD, ANDROID_KEY_PASSWORD, ANDROID_KEY_ALIAS), MAPBOX_TOKEN, GOOGLE_SERVICES_JSON_BASE64.
2. Bump `version:` in `mobile/pubspec.yaml`, push; the Android workflow builds release APKs.
3. Play needs an **AAB** for new apps: run `flutter build appbundle --release` with the same `--dart-define`s (add a CI step when publishing starts).
4. Enrol in Play App Signing; upload to Internal testing first, then Closed testing (new personal developer accounts must run a closed test with at least 12 testers for 14 days before production).
