#!/usr/bin/env python3
"""Switch the Expo-prebuilt release build to the Mizani upload key.

Used by .github/workflows/expo-android.yml only when ANDROID_KEYSTORE_BASE64 is set.
The key values come from android/gradle.properties (MIZANI_UPLOAD_*), written by the workflow,
so no secret is ever in this repo. If the generated build file doesn't look as expected the
script leaves it alone (the APK stays debug-signed) and says so, rather than failing the build.
"""
import pathlib
import re
import sys

path = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else "android/app/build.gradle")
if not path.exists():
    print(f"::warning::{path} not found; APK stays debug-signed")
    sys.exit(0)
src = path.read_text()
if "MIZANI_UPLOAD_STORE_FILE" in src:
    print("release signing already patched")
    sys.exit(0)

release_cfg = """
        release {
            if (project.hasProperty('MIZANI_UPLOAD_STORE_FILE')) {
                storeFile file(MIZANI_UPLOAD_STORE_FILE)
                storePassword MIZANI_UPLOAD_STORE_PASSWORD
                keyAlias MIZANI_UPLOAD_KEY_ALIAS
                keyPassword MIZANI_UPLOAD_KEY_PASSWORD
            }
        }"""

m = re.search(r"signingConfigs\s*\{", src)
if not m:
    print("::warning::no signingConfigs block; APK stays debug-signed")
    sys.exit(0)
src = src[: m.end()] + release_cfg + src[m.end():]

# In buildTypes { release { ... signingConfig signingConfigs.debug ... } } use the release config.
bt = re.search(r"buildTypes\s*\{", src)
rel = re.search(r"\n\s*release\s*\{", src[bt.end():]) if bt else None
if not rel:
    print("::warning::no buildTypes.release block; APK stays debug-signed")
    sys.exit(0)
start = bt.end() + rel.end()
seg_end = src.find("signingConfig signingConfigs.debug", start)
next_block = src.find("}", start)
if seg_end == -1 or (next_block != -1 and seg_end > src.find("\n    }", start)):
    print("::warning::release buildType has no debug signingConfig line; APK stays debug-signed")
    sys.exit(0)
src = src[:seg_end] + "signingConfig signingConfigs.release" + src[seg_end + len("signingConfig signingConfigs.debug"):]
path.write_text(src)
print("release build now signed with the Mizani upload key")
