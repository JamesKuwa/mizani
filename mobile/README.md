# Mizani Android app (Flutter)

Platform folders are generated in CI (`flutter create` + `tool/patch_android.py`), so `mobile/` holds only Dart code.

Local run:
```bash
cd mobile
flutter create --platforms=android --org ke.mizani --project-name mizani . && rm -rf test && python3 tool/patch_android.py
flutter run --dart-define=SUPABASE_ANON_KEY=<anon key> --dart-define=MEDIA_BASE_URL=<r2 public url>
```
APK: GitHub → Actions → "Android APK" → artifact `mizani-apk` (use the arm64 file on most phones).

Screens: Discover (vertical reels + filters: origin Nairobi/Mombasa, drive time, budget, car, vibe) → Venue (resident/non-resident toggle, ground truth, passes) → Checkout (M-Pesa STK or split with friends) → Wallet (Ed25519-signed QR verified offline, backup code, gate & emergency calls) · Drop (Thursday countdown + live deals) · Me (Google or email link sign-in).
