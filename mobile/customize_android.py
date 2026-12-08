"""Makes the generated Capacitor project into AURA BREAK: icons, splash, theme, manifest, version and signing.
python mobile/customize_android.py     (safe to run again; run after `npx cap add android`)"""
import os
import re
import secrets
import subprocess
import sys

from PIL import Image, ImageDraw

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
RES = os.path.join(HERE, "android", "app", "src", "main", "res")
SRC_ICON = os.path.join(ROOT, "src-tauri", "icons", "icon.png")
NIGHT = (11, 26, 31, 255)
VERSION, CODE = "1.4.0", 140
TOOLS = os.environ.get("AURABREAK_ANDROID_TOOLS") or os.path.join(os.path.dirname(ROOT), "_android_toolchain")


def write(path, text):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    open(path, "w", encoding="utf-8", newline="\n").write(text)


def sub(path, pairs):
    s = open(path, encoding="utf-8").read()
    for a, b in pairs:
        if b in s:
            continue
        assert a in s, (path, a)
        s = s.replace(a, b, 1)
    open(path, "w", encoding="utf-8", newline="\n").write(s)


# ---- icons: the app icon on the valley night colour, square, round and adaptive ----
icon = Image.open(SRC_ICON).convert("RGBA")
legacy = {"mdpi": 48, "hdpi": 72, "xhdpi": 96, "xxhdpi": 144, "xxxhdpi": 192}
for d, px in legacy.items():
    base = Image.new("RGBA", (px, px), NIGHT)
    art = icon.resize((int(px * 0.84), int(px * 0.84)), Image.LANCZOS)
    base.alpha_composite(art, ((px - art.width) // 2, (px - art.height) // 2))
    sq = base.copy()
    m = Image.new("L", (px, px), 0)
    ImageDraw.Draw(m).rounded_rectangle((0, 0, px - 1, px - 1), radius=int(px * 0.18), fill=255)
    sq.putalpha(m)
    sq.save(os.path.join(RES, f"mipmap-{d}", "ic_launcher.png"))
    rd = base.copy()
    m = Image.new("L", (px, px), 0)
    ImageDraw.Draw(m).ellipse((0, 0, px - 1, px - 1), fill=255)
    rd.putalpha(m)
    rd.save(os.path.join(RES, f"mipmap-{d}", "ic_launcher_round.png"))
for d, px in {"mdpi": 108, "hdpi": 162, "xhdpi": 216, "xxhdpi": 324, "xxxhdpi": 432}.items():
    fg = Image.new("RGBA", (px, px), (0, 0, 0, 0))
    art = icon.resize((int(px * 0.62), int(px * 0.62)), Image.LANCZOS)
    fg.alpha_composite(art, ((px - art.width) // 2, (px - art.height) // 2))
    fg.save(os.path.join(RES, f"mipmap-{d}", "ic_launcher_foreground.png"))
write(os.path.join(RES, "values", "ic_launcher_background.xml"),
      '<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">#0B1A1F</color>\n</resources>\n')
# the template's vector foreground would be unused, and its drawable would hide the new one
for stale in ("drawable-v24/ic_launcher_foreground.xml",):
    p = os.path.join(RES, stale)
    if os.path.exists(p):
        os.remove(p)

# ---- splash: the icon on the night colour ----
for folder in sorted(os.listdir(RES)):
    if folder.startswith("drawable") and os.path.exists(os.path.join(RES, folder, "splash.png")):
        land = "land" in folder
        w, h = (960, 540) if land else (540, 960)
        img = Image.new("RGBA", (w, h), (11, 13, 16, 255))
        art = icon.resize((220, 220), Image.LANCZOS)
        img.alpha_composite(art, ((w - 220) // 2, (h - 220) // 2))
        img.convert("RGB").save(os.path.join(RES, folder, "splash.png"), optimize=True)

# ---- the notification's small icon (a drop, white) ----
write(os.path.join(RES, "drawable", "ic_stat_aura.xml"), """<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android" android:width="24dp" android:height="24dp" android:viewportWidth="24" android:viewportHeight="24">
    <path android:fillColor="#FFFFFFFF" android:pathData="M12,2.5C12,2.5 5.5,10 5.5,14.5a6.5,6.5 0 0 0 13,0C18.5,10 12,2.5 12,2.5z"/>
</vector>
""")

# ---- theme: night colours behind the page and the system bars ----
write(os.path.join(RES, "values", "aura_colors.xml"),
      '<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="aura_night">#0B0D10</color>\n</resources>\n')
sub(os.path.join(RES, "values", "styles.xml"), [
    ('''        <item name="android:background">@null</item>
    </style>''', '''        <item name="android:background">@null</item>
        <item name="android:windowBackground">@color/aura_night</item>
        <item name="android:statusBarColor">@android:color/transparent</item>
        <item name="android:navigationBarColor">@android:color/transparent</item>
    </style>'''),
    ('''        <item name="android:background">@drawable/splash</item>
    </style>''', '''        <item name="android:background">@drawable/splash</item>
        <item name="windowSplashScreenBackground">@color/aura_night</item>
    </style>'''),
])

# ---- manifest: portrait, nothing backed up to the cloud, no clear-text traffic ----
man = os.path.join(HERE, "android", "app", "src", "main", "AndroidManifest.xml")
sub(man, [
    ('android:allowBackup="true"', 'android:allowBackup="false"\n        android:usesCleartextTraffic="false"'),
    ('android:name=".MainActivity"', 'android:name=".MainActivity"\n            android:screenOrientation="portrait"'),
])

# ---- no internet permission: the app needs none, and the film and guide say it keeps everything on the phone ----
s_ = open(man, encoding="utf-8").read()
s_ = s_.replace('    <uses-permission android:name="android.permission.INTERNET" />\n', "")
open(man, "w", encoding="utf-8", newline="\n").write(s_)

# ---- version and signing ----
gradle = os.path.join(HERE, "android", "app", "build.gradle")
sub(gradle, [
    ("versionCode 1\n", f"versionCode {CODE}\n"),
    ('versionName "1.0"', f'versionName "{VERSION}"'),
    ("    buildTypes {\n        release {\n            minifyEnabled false",
     """    signingConfigs {
        release {
            def props = new Properties()
            def f = file("../../signing/keystore.properties")
            if (f.exists()) {
                f.withInputStream { props.load(it) }
                storeFile file("../../signing/" + props["storeFile"])
                storePassword props["storePassword"]
                keyAlias props["keyAlias"]
                keyPassword props["keyPassword"]
            }
        }
    }
    buildTypes {
        release {
            signingConfig signingConfigs.release
            minifyEnabled false"""),
])

# ---- a signing key, made once and kept beside the project. Never printed. ----
sign = os.path.join(HERE, "signing")
os.makedirs(sign, exist_ok=True)
props = os.path.join(sign, "keystore.properties")
if not os.path.exists(props):
    pw = secrets.token_urlsafe(24)
    jdk = sorted(d for d in os.listdir(os.path.join(TOOLS, "jdk")) if d.startswith("jdk-21"))[0]
    keytool = os.path.join(TOOLS, "jdk", jdk, "bin", "keytool.exe")
    subprocess.run([keytool, "-genkeypair", "-keystore", os.path.join(sign, "aurabreak-release.jks"), "-alias", "aurabreak",
                    "-keyalg", "RSA", "-keysize", "4096", "-validity", "10000", "-storepass", pw, "-keypass", pw,
                    "-dname", "CN=Tarunabh Dutta, O=TD Film Studio, L=Guwahati, C=IN"], check=True, capture_output=True)
    write(props, f"storeFile=aurabreak-release.jks\nstorePassword={pw}\nkeyAlias=aurabreak\nkeyPassword={pw}\n")
    write(os.path.join(sign, "README.txt"),
          "This folder holds the key that signs AURA BREAK for Android.\n"
          "Keep a copy of this whole folder somewhere safe. A phone only accepts an update that is signed with the same key,\n"
          "so if the key is lost, the app must be uninstalled before a new build can be installed.\n"
          "It is never pushed to GitHub and never goes into the installer folder.\n")
write(os.path.join(HERE, "android", "local.properties"), "sdk.dir=" + os.path.join(TOOLS, "sdk").replace("\\", "\\\\").replace(":", "\\:") + "\n")
print("customized")
