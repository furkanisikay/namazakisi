/**
 * Expo Config Plugin — acilmis bildirimin karti (`UNNotificationContentExtension`).
 *
 * Kaynak: `targets/bildirim/` (tek Swift dosyasi + `sahneler/*.webp`). Kapali bildirimi ve
 * dugmeleri SISTEM cizer; uzanti yalniz basili tutunca/asagi cekince gorunen govdeyi cizer.
 * Uzanti yoksa ya da yuklenemezse sistem ekli resmi ve yaziyi gosterir (duz dusus).
 *
 * BAYRAK: `app.json` → `etkin`. Yeni hedef yeni paket kimligi + imza profili ister: yayin
 * derlemesi once `scripts/eas-uzanti-imzasi.js ac` kosar, kurulamazsa bayragi o derleme icin
 * kapatir. `NAMAZ_IOS_BILDIRIM=1`/`0` simulator derlemelerinde ezer (EAS sunucusunda yoktur).
 */
const fs = require('fs');
const path = require('path');

const { easUzantisiniBildir, uzantiHedefiniEkle } = require('./withNamazWidget');

// Global eas-cli baglaminda @expo/config-plugins bulunamayabilir → eklenti no-op (withNamazWidget ile ayni).
let eklentiAraclari = null;
try {
  eklentiAraclari = require('@expo/config-plugins');
} catch {
  eklentiAraclari = null;
}

const HEDEF_ADI = 'NamazBildirim';
const KAYNAK = path.join(__dirname, '..', 'targets', 'bildirim');
const SAHNELER = path.join(KAYNAK, 'sahneler');
/** Karti cizilen kategoriler; listede olmayan duz gorunur. Nobetci: `withBildirimKarti.test.ts`. */
const KATEGORILER = [
  'resimli_category',
  'muhafiz_category',
  'ios_cami_category',
  'muhasebe_tek_category',
  'muhasebe_coklu_category',
  'vakit_bildirim',
  'sahur_teheccud_category',
];

/**
 * Kod yalniz PROTOKOL kullandigi icin baglayici UserNotificationsUI'yi atar; sistemin aradigi
 * baglam sinifi bulunamaz ve uzanti acilir acilmaz coker (bos beyaz kutu). Bag acikca verilir.
 */
const EK_AYARLAR = { OTHER_LDFLAGS: '"$(inherited) -framework UserNotificationsUI"' };

function etkinMi(secenekler, ortam = process.env) {
  if (ortam.NAMAZ_IOS_BILDIRIM === '1') return true;
  if (ortam.NAMAZ_IOS_BILDIRIM === '0') return false;
  return Boolean(secenekler && secenekler.etkin === true);
}

/** Surum ana uygulamayla AYNI olmali (App Store dogrulamasi). */
function infoPlistIcerigi(surum, derleme) {
  const satir = (anahtar, deger) => `  <key>${anahtar}</key>\n  <string>${deger}</string>`;
  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
${[
  ['CFBundleDevelopmentRegion', '$(DEVELOPMENT_LANGUAGE)'],
  ['CFBundleDisplayName', 'Namaz Akışı'],
  ['CFBundleExecutable', '$(EXECUTABLE_NAME)'],
  ['CFBundleIdentifier', '$(PRODUCT_BUNDLE_IDENTIFIER)'],
  ['CFBundleInfoDictionaryVersion', '6.0'],
  ['CFBundleName', '$(PRODUCT_NAME)'],
  ['CFBundlePackageType', '$(PRODUCT_BUNDLE_PACKAGE_TYPE)'],
  ['CFBundleShortVersionString', surum],
  ['CFBundleVersion', derleme],
].map(([a, d]) => satir(a, d)).join('\n')}
  <key>NSExtension</key>
  <dict>
    <key>NSExtensionPointIdentifier</key>
    <string>com.apple.usernotifications.content-extension</string>
    <key>NSExtensionPrincipalClass</key>
    <string>BildirimKartiKontrolcusu</string>
    <key>NSExtensionAttributes</key>
    <dict>
      <key>UNNotificationExtensionCategory</key>
      <array>
${KATEGORILER.map((k) => `        <string>${k}</string>`).join('\n')}
      </array>
      <key>UNNotificationExtensionDefaultContentHidden</key>
      <true/>
      <key>UNNotificationExtensionInitialContentSizeRatio</key>
      <real>0.42</real>
    </dict>
  </dict>
</dict>
</plist>
`;
}

function withBildirimKarti(config, secenekler) {
  if (!eklentiAraclari || !etkinMi(secenekler)) return config;
  const { withXcodeProject, IOSConfig } = eklentiAraclari;
  const kimlik = `${config.ios.bundleIdentifier}.bildirim`;
  return withXcodeProject(easUzantisiniBildir(config, kimlik, HEDEF_ADI, {}), (mod) => {
    const { projectRoot, platformProjectRoot } = mod.modRequest;
    const hedef = path.join(platformProjectRoot, HEDEF_ADI);
    const resimler = fs.readdirSync(SAHNELER).filter((ad) => ad.endsWith('.webp')).sort();
    fs.mkdirSync(hedef, { recursive: true });
    fs.copyFileSync(path.join(KAYNAK, 'BildirimKarti.swift'), path.join(hedef, 'BildirimKarti.swift'));
    for (const ad of resimler) fs.copyFileSync(path.join(SAHNELER, ad), path.join(hedef, ad));
    fs.writeFileSync(path.join(hedef, 'Info.plist'), infoPlistIcerigi(mod.version || '1.0.0', (mod.ios && mod.ios.buildNumber) || '1'));
    const { uuid: anaHedefUuid } = IOSConfig.XcodeUtils.getApplicationNativeTarget({
      project: mod.modResults,
      projectName: IOSConfig.XcodeUtils.getProjectName(projectRoot),
    });
    uzantiHedefiniEkle(mod.modResults, {
      anaHedefUuid, kimlik, kaynaklar: ['BildirimKarti.swift'], paketKaynaklari: resimler, hedefAdi: HEDEF_ADI, ekAyarlar: EK_AYARLAR,
    });
    return mod;
  });
}

module.exports = withBildirimKarti;
module.exports.etkinMi = etkinMi;
module.exports.infoPlistIcerigi = infoPlistIcerigi;
module.exports.KATEGORILER = KATEGORILER;
module.exports.HEDEF_ADI = HEDEF_ADI;
module.exports.EK_AYARLAR = EK_AYARLAR;
