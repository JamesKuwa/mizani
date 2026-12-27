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
