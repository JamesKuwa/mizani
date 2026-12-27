# Audio packs

Offline audio guides that land in the Trip Wallet and play with zero signal.

## Rules
- Only real recorded audio (venue guides, licensed narrators). Nothing generated or invented.
- Never sold as an in-app digital purchase. Packs are either bought at **web checkout**
  (added to the booking through `create_booking(p_addons)` → `booking_addons`) or
  **bundled** free with a pass (`price_kes = 0`).
- Prices in integer KES cents, like everything else.

## Data
One `addons` row per pack:

| column | value |
|---|---|
| kind | `audio_guide` |
| title | e.g. "Hell's Gate walking guide" |
| venue_id | the venue it belongs to (or null + `region_slug` for a region-wide pack) |
| price_kes | cents; `0` = bundled with every confirmed booking at that venue/region |
| r2_key | object key of the zip in the private R2 bucket, e.g. `audio/hells-gate-v1.zip` |
| geofences | optional `[{lat,lng,radius_m,track}]` for later auto-play |

`my_audio_packs()` (migration 012) lists what the signed-in traveller may download.
The `audio-pack` Edge Function re-checks that list and returns a 15-minute signed R2 URL.

## Zip format
```
manifest.json
01-gate.mp3
02-gorge.mp3
```
`manifest.json`:
```json
{
  "version": 1,
  "title": "Hell's Gate walking guide",
  "language": "en",
  "narrator": "Name of the real narrator",
  "recorded": "2027-01",
  "tracks": [
    { "file": "01-gate.mp3", "title": "Elsa Gate", "duration_s": 95 },
    { "file": "02-gorge.mp3", "title": "Lower Gorge", "duration_s": 210, "lat": -0.91, "lng": 36.31 }
  ]
}
```
MP3 or M4A (AAC), mono 64 kbps is plenty for speech (~0.5 MB a minute). Track files must sit
at the zip root; the app rejects paths with `/` or `..`.

## Setup (owner)
- Private R2 bucket; repo secrets `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`
  (an R2 API token with Object Read on that bucket) and repo variable `R2_BUCKET`.
  `deploy.yml` passes them to the functions on the next push to main.
- Upload the zip, then insert the `addons` row (admin page in step 4, or SQL).
