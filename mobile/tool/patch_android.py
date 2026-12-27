"""Run after `flutter create --platforms=android .` to apply Mizani's Android settings."""
import pathlib, re

root = pathlib.Path(__file__).resolve().parent.parent / "android" / "app"

# applicationId + minSdk
for name in ("build.gradle.kts", "build.gradle"):
    g = root / name
    if g.exists():
        s = g.read_text()
        s = re.sub(r'applicationId\s*=?\s*"[^"]+"', 'applicationId = "ke.mizani.app"' if name.endswith("kts") else 'applicationId "ke.mizani.app"', s)
        s = re.sub(r"minSdk\s*=\s*flutter\.minSdkVersion", "minSdk = 23", s)
        s = re.sub(r"minSdkVersion\s+flutter\.minSdkVersion", "minSdkVersion 23", s)
        g.write_text(s)

m = root / "src" / "main" / "AndroidManifest.xml"
s = m.read_text()
s = s.replace('android:label="mizani"', 'android:label="Mizani"')
if "android.permission.INTERNET" not in s:
    s = s.replace("<application", '<uses-permission android:name="android.permission.INTERNET"/>\n    <application', 1)
deeplink = '''
            <intent-filter>
                <action android:name="android.intent.action.VIEW"/>
                <category android:name="android.intent.category.DEFAULT"/>
                <category android:name="android.intent.category.BROWSABLE"/>
                <data android:scheme="ke.mizani.app" android:host="login-callback"/>
            </intent-filter>'''
if "ke.mizani.app" not in s:
    s = s.replace("</activity>", deeplink + "\n        </activity>", 1)
# tel: links on Android 11+
if "<queries>" in s and "android.intent.action.DIAL" not in s:
    s = s.replace("<queries>", '<queries>\n        <intent><action android:name="android.intent.action.DIAL"/></intent>', 1)
m.write_text(s)
print("patched", m)

# Release signing: used only when android/key.properties exists (written in CI from
# repo secrets). Without it the build stays debug-signed for sideloading.
props = root.parent / "key.properties"
kts = root / "build.gradle.kts"
if props.exists() and kts.exists():
    s = kts.read_text()
    if "signingConfigs" not in s:
        loader = '''import java.util.Properties
import java.io.FileInputStream

val keystoreProperties = Properties().apply {
    val f = rootProject.file("key.properties")
    if (f.exists()) load(FileInputStream(f))
}
'''
        s = loader + s
        block = '''    signingConfigs {
        create("release") {
            keyAlias = keystoreProperties["keyAlias"] as String
            keyPassword = keystoreProperties["keyPassword"] as String
            storeFile = file(keystoreProperties["storeFile"] as String)
            storePassword = keystoreProperties["storePassword"] as String
        }
    }

    buildTypes {'''
        s = s.replace("    buildTypes {", block, 1)
        s = s.replace('signingConfig = signingConfigs.getByName("debug")', 'signingConfig = signingConfigs.getByName("release")')
        kts.write_text(s)
        print("release signing enabled")

# Firebase (FCM): only when CI wrote android/app/google-services.json from the
# GOOGLE_SERVICES_JSON_BASE64 repo secret. Without it the app builds and skips push.
gs = root / "google-services.json"
if gs.exists():
    settings = root.parent / "settings.gradle.kts"
    if settings.exists():
        st = settings.read_text()
        if "com.google.gms.google-services" not in st:
            st = re.sub(r"(plugins\s*\{)", r'\1\n    id("com.google.gms.google-services") version "4.4.2" apply false', st, count=1)
            settings.write_text(st)
    kts = root / "build.gradle.kts"
    if kts.exists():
        s2 = kts.read_text()
        if "com.google.gms.google-services" not in s2:
            s2 = re.sub(r"(plugins\s*\{[^}]*?)\n\}", r'\1\n    id("com.google.gms.google-services")\n}', s2, count=1)
            kts.write_text(s2)
    m2 = root / "src" / "main" / "AndroidManifest.xml"
    ms = m2.read_text()
    if "POST_NOTIFICATIONS" not in ms:
        ms = ms.replace("<application", '<uses-permission android:name="android.permission.POST_NOTIFICATIONS"/>\n    <application', 1)
        m2.write_text(ms)
    print("firebase: google-services plugin applied")
else:
    print("firebase: no google-services.json, push disabled in this build")
