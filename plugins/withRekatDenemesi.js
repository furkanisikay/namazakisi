/**
 * Expo Config Plugin — rekât sayma DENEMESİ (`docs/ajan/rekat-sayma.md > iOS denemesi`).
 *
 * `NAMAZ_IOS_REKAT_DENEME=1` ile alınan derlemede (yalnız TestFlight):
 *   - iPhone kilitliyken de saymayı dener (`KilitliDeneme`, antrenman oturumu),
 *   - Apple Watch'a "Rekât say" sayfası eklenir (`plugins/withNamazSaat.js` aynı bayrağı okur).
 * İkisi de HealthKit yetkisi ister. Bayrak yokken yapılandırmaya HİÇ dokunulmaz: mağaza
 * derlemesinde Sağlık izni ve kodu yoktur.
 */
const SAGLIK = 'com.apple.developer.healthkit';
const SAGLIK_ACIKLAMASI = 'Rekât sayarken ekran kapalıyken de hareketi ölçebilmek için. Sağlık kayıtlarınız okunmaz, kayıt yazılmaz.';
const SAGLIK_ANAHTARLARI = ['NSHealthShareUsageDescription', 'NSHealthUpdateUsageDescription'];

const denemeMi = (ortam = process.env) => ortam.NAMAZ_IOS_REKAT_DENEME === '1';

let araclar;
try {
  araclar = require('@expo/config-plugins');
} catch {
  araclar = null;
}

function withRekatDenemesi(config) {
  if (!denemeMi()) return config;
  config.extra = { ...(config.extra || {}), rekatDenemesi: true };
  if (!araclar) return config;
  config = araclar.withEntitlementsPlist(config, (mod) => {
    mod.modResults[SAGLIK] = true;
    return mod;
  });
  return araclar.withInfoPlist(config, (mod) => {
    for (const a of SAGLIK_ANAHTARLARI) mod.modResults[a] = SAGLIK_ACIKLAMASI;
    return mod;
  });
}

module.exports = withRekatDenemesi;
Object.assign(module.exports, { denemeMi, SAGLIK, SAGLIK_ACIKLAMASI, SAGLIK_ANAHTARLARI });
