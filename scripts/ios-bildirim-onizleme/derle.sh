#!/usr/bin/env bash
# Deneme uygulamasini Xcode projesi olmadan derler. Kullanim: derle.sh <cikis.app> [saat]
set -euo pipefail
APP="$1"; KOK="$(cd "$(dirname "$0")/../.." && pwd)"
rm -rf "$APP"; mkdir -p "$APP"
SDK=iphonesimulator; HEDEF=ios17.0; KAYNAK=main.swift; AILE=1; SURUM=17.0; EK=""
if [ "${2:-}" = saat ]; then
  SDK=watchsimulator; HEDEF=watchos10.0; KAYNAK=saat.swift; AILE=4; SURUM=10.0
  EK="<key>WKApplication</key><true/><key>WKWatchOnly</key><true/>"
fi
xcrun -sdk "$SDK" swiftc -parse-as-library -O -target "$(uname -m)-apple-$HEDEF-simulator" \
  "$KOK/scripts/ios-bildirim-onizleme/$KAYNAK" -o "$APP/Onizleme"
cp "$KOK"/assets/bildirim/*.jpg "$APP/"
sips -z 120 120 "$KOK/assets/icon.png" --out "$APP/Simge60x60@2x.png" >/dev/null
sips -z 180 180 "$KOK/assets/icon.png" --out "$APP/Simge60x60@3x.png" >/dev/null
cat > "$APP/Info.plist" <<P
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
<key>CFBundleIdentifier</key><string>com.furkanisikay.namazakisi.onizleme${2:+.saat}</string>
<key>CFBundleExecutable</key><string>Onizleme</string>
<key>CFBundleName</key><string>Namaz Akışı</string>
<key>CFBundleDisplayName</key><string>Namaz Akışı</string>
<key>CFBundlePackageType</key><string>APPL</string>
<key>CFBundleVersion</key><string>1</string>
<key>CFBundleShortVersionString</key><string>1.0</string>
<key>MinimumOSVersion</key><string>$SURUM</string>
<key>UIDeviceFamily</key><array><integer>$AILE</integer></array>
$EK
<key>UILaunchScreen</key><dict/>
<key>UIApplicationSceneManifest</key><dict><key>UIApplicationSupportsMultipleScenes</key><false/></dict>
<key>CFBundleIcons</key><dict><key>CFBundlePrimaryIcon</key><dict><key>CFBundleIconFiles</key><array><string>Simge60x60</string></array></dict></dict>
</dict></plist>
P
if [ -z "${2:-}" ]; then
  # Acilan karti cizen uzanti, uygulamadakiyle ayni kaynak ve ayni Info.plist.
  EKLENTI="$APP/PlugIns/BildirimKarti.appex"; mkdir -p "$EKLENTI"
  xcrun -sdk iphonesimulator swiftc -parse-as-library -O -application-extension -module-name BildirimKarti \
    -target "$(uname -m)-apple-ios16.2-simulator" -Xlinker -e -Xlinker _NSExtensionMain -framework UserNotificationsUI \
    "$KOK/targets/bildirim/BildirimKarti.swift" -o "$EKLENTI/BildirimKarti"
  otool -L "$EKLENTI/BildirimKarti" | grep UserNotificationsUI
  cp "$KOK"/targets/bildirim/sahneler/*.webp "$EKLENTI/"
  (cd "$KOK" && node -e "process.stdout.write(require('./plugins/withBildirimKarti').infoPlistIcerigi('1.0','1'))") \
    | sed -e 's/$(EXECUTABLE_NAME)/BildirimKarti/;s/$(PRODUCT_NAME)/BildirimKarti/;s/$(DEVELOPMENT_LANGUAGE)/tr/;s/$(PRODUCT_BUNDLE_PACKAGE_TYPE)/XPC!/' \
          -e 's/$(PRODUCT_BUNDLE_IDENTIFIER)/com.furkanisikay.namazakisi.onizleme.bildirim/' > "$EKLENTI/Info.plist"
  plutil -insert MinimumOSVersion -string 16.2 "$EKLENTI/Info.plist"
  codesign --force --sign - "$EKLENTI"
fi
codesign --force --sign - "$APP"
