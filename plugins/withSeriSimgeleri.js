/**
 * Expo Config Plugin — iOS'ta seriye göre değişen uygulama simgesi (buzlu, çözülen).
 *
 * `assets/simge/*.png` ana hedefin varlık kataloğuna ayrı `appiconset` olarak yazılır ve
 * `ASSETCATALOG_COMPILER_ALTERNATE_APPICON_NAMES` ile derlenir (`CFBundleAlternateIcons`'ı actool
 * üretir). Adlar `SeriHali.simge` (Swift) ile aynıdır; simgeyi `SeriSimgesi.uygula` değiştirir.
 */
const fs = require('fs');
const path = require('path');

let eklentiAraclari = null;
try {
  eklentiAraclari = require('@expo/config-plugins');
} catch {
  eklentiAraclari = null;
}

const KOK = path.join(__dirname, '..');
const SIMGELER = { SimgeBuzlu: 'buzlu.png', SimgeCozulen: 'cozulen.png' };
const AYAR = 'ASSETCATALOG_COMPILER_ALTERNATE_APPICON_NAMES';

function simgeleriYaz(katalog) {
  for (const [ad, dosya] of Object.entries(SIMGELER)) {
    const dizin = path.join(katalog, `${ad}.appiconset`);
    fs.mkdirSync(dizin, { recursive: true });
    fs.copyFileSync(path.join(KOK, 'assets', 'simge', dosya), path.join(dizin, dosya));
    const icerik = {
      images: [{ filename: dosya, idiom: 'universal', platform: 'ios', size: '1024x1024' }],
      info: { author: 'expo', version: 1 },
    };
    fs.writeFileSync(path.join(dizin, 'Contents.json'), JSON.stringify(icerik, null, 2));
  }
}

/** Yalnız ana hedefin yapılandırmalarına yazar (uzantıların kataloğu yok). */
function ayariYaz(proje, anaHedef) {
  const liste = proje.pbxXCConfigurationList()[anaHedef.buildConfigurationList];
  const bolum = proje.pbxXCBuildConfigurationSection();
  for (const { value } of liste.buildConfigurations) {
    bolum[value].buildSettings[AYAR] = `"${Object.keys(SIMGELER).join(' ')}"`;
  }
}

function withSeriSimgeleri(config) {
  if (!eklentiAraclari) return config;
  const { withXcodeProject, IOSConfig } = eklentiAraclari;
  return withXcodeProject(config, (mod) => {
    const { projectRoot, platformProjectRoot } = mod.modRequest;
    const projectName = IOSConfig.XcodeUtils.getProjectName(projectRoot);
    simgeleriYaz(path.join(platformProjectRoot, projectName, 'Images.xcassets'));
    ayariYaz(mod.modResults, IOSConfig.XcodeUtils.getApplicationNativeTarget({ project: mod.modResults, projectName }).target);
    return mod;
  });
}

module.exports = withSeriSimgeleri;
module.exports.SIMGELER = SIMGELER;
module.exports.simgeleriYaz = simgeleriYaz;
