#!/usr/bin/env bash
# Deneme uygulamasini Xcode projesi olmadan derler. Kullanim: derle.sh <cikis.app>
set -euo pipefail
APP="$1"; KOK="$(cd "$(dirname "$0")/../.." && pwd)"
rm -rf "$APP"; mkdir -p "$APP"
xcrun -sdk iphonesimulator swiftc -parse-as-library -O -target "$(uname -m)-apple-ios17.0-simulator" \
  "$KOK/scripts/ios-bildirim-onizleme/main.swift" -o "$APP/Onizleme"
cp "$KOK"/assets/bildirim/*.jpg "$APP/"
sips -z 120 120 "$KOK/assets/icon.png" --out "$APP/Simge60x60@2x.png" >/dev/null
sips -z 180 180 "$KOK/assets/icon.png" --out "$APP/Simge60x60@3x.png" >/dev/null
cat > "$APP/Info.plist" <<'P'
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
<key>CFBundleIdentifier</key><string>com.furkanisikay.namazakisi.onizleme</string>
<key>CFBundleExecutable</key><string>Onizleme</string>
<key>CFBundleName</key><string>Namaz Akışı</string>
<key>CFBundleDisplayName</key><string>Namaz Akışı</string>
<key>CFBundlePackageType</key><string>APPL</string>
<key>CFBundleVersion</key><string>1</string>
<key>CFBundleShortVersionString</key><string>1.0</string>
<key>MinimumOSVersion</key><string>17.0</string>
<key>UIDeviceFamily</key><array><integer>1</integer></array>
<key>UILaunchScreen</key><dict/>
<key>UIApplicationSceneManifest</key><dict><key>UIApplicationSupportsMultipleScenes</key><false/></dict>
<key>CFBundleIcons</key><dict><key>CFBundlePrimaryIcon</key><dict><key>CFBundleIconFiles</key><array><string>Simge60x60</string></array></dict></dict>
</dict></plist>
P
codesign --force --sign - "$APP"
